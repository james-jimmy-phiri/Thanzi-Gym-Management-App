<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function index(Request $request): Response
    {
        [$from, $to] = $this->range($request);
        $inactiveDays = max(1, (int) $request->integer('inactive_days', 14));
        $q = trim((string) $request->query('q', ''));

        // Member-name/number matcher applied to member-scoped report rows.
        $memberMatches = function ($member) use ($q) {
            if ($q === '' || ! $member) {
                return true;
            }
            $needle = mb_strtolower($q);
            $haystack = mb_strtolower(trim(
                ($member->first_name ?? '').' '.($member->last_name ?? '').' '.($member->member_number ?? '')
            ));

            return str_contains($haystack, $needle);
        };
        $memberQuery = function ($query) use ($q) {
            $query->when($q !== '', fn ($w) => $w->where(function ($inner) use ($q) {
                $inner->where('first_name', 'like', "%{$q}%")
                    ->orWhere('last_name', 'like', "%{$q}%")
                    ->orWhere('member_number', 'like', "%{$q}%");
            }));
        };

        $attendanceRecords = AttendanceRecord::query()
            ->whereHas('session', fn ($query) => $query->whereBetween('session_date', [$from->toDateString(), $to->toDateString()]))
            ->with([
                'member:id,first_name,last_name,member_number',
                'session:id,session_date,name,trainer_id',
                'session.trainer:id,name',
            ])
            ->latest('marked_at')
            ->get()
            ->filter(fn ($record) => $memberMatches($record->member))
            ->values();

        $attendanceByStatus = $attendanceRecords->groupBy('status')->map->count();

        $attendanceByTrainer = $attendanceRecords
            ->groupBy(fn ($record) => $record->session?->trainer_id ?? 0)
            ->map(fn ($records, $trainerId) => [
                'trainer' => $trainerId
                    ? ($records->first()->session?->trainer?->name ?? 'Unknown')
                    : 'Reception / open gym',
                'total' => $records->count(),
                'attended' => $records->whereIn('status', ['present', 'late'])->count(),
                'absent' => $records->where('status', 'absent')->count(),
            ])
            ->sortByDesc('total')
            ->values();

        $attendanceBySession = $attendanceRecords
            ->groupBy('attendance_session_id')
            ->map(fn ($records) => [
                'session' => $records->first()->session?->name ?? 'Session',
                'date' => $records->first()->session?->session_date?->toDateString(),
                'trainer' => $records->first()->session?->trainer?->name,
                'total' => $records->count(),
                'attended' => $records->whereIn('status', ['present', 'late'])->count(),
                'by_status' => $records->groupBy('status')->map->count(),
            ])
            ->sortByDesc('total')
            ->take(20)
            ->values();
        $topVisitors = $attendanceRecords
            ->whereIn('status', ['present', 'late'])
            ->groupBy('member_id')
            ->map(fn ($records) => [
                'member' => $records->first()->member,
                'visits' => $records->count(),
                'last_visit' => $records->max('marked_at'),
            ])
            ->sortByDesc('visits')
            ->take(10)
            ->values();

        $cutoff = today()->subDays($inactiveDays)->toDateString();
        $inactiveMembers = Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->whereDoesntHave('attendanceRecords', function ($query) use ($cutoff) {
                $query->whereIn('status', ['present', 'late'])
                    ->whereHas('session', fn ($session) => $session->where('session_date', '>=', $cutoff));
            })
            ->tap($memberQuery)
            ->with('lastAttendance.session')
            ->orderBy('first_name')
            ->limit(20)
            ->get();

        $invoices = Invoice::query()
            ->with('member:id,member_number,first_name,last_name')
            ->whereBetween('issued_on', [$from->toDateString(), $to->toDateString()])
            ->get()
            ->filter(fn ($invoice) => $memberMatches($invoice->member))
            ->values();
        $payments = Payment::query()
            ->with('member:id,member_number,first_name,last_name')
            ->where('status', 'confirmed')
            ->whereBetween('paid_on', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
            ->get()
            ->filter(fn ($payment) => $memberMatches($payment->member))
            ->values();

        // Daily reconciliation: totals by date, method, cashier and status.
        $reconciliation = Payment::query()
            ->with('receiver:id,name')
            ->whereBetween('paid_on', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
            ->get()
            ->groupBy(fn ($payment) => implode('|', [
                $payment->paid_on?->toDateString(),
                $payment->method,
                $payment->receiver?->name ?? '—',
                $payment->status,
            ]))
            ->map(fn ($group) => [
                'date' => $group->first()->paid_on?->toDateString(),
                'method' => $group->first()->method,
                'receiver' => $group->first()->receiver?->name ?? '—',
                'status' => $group->first()->status,
                'count' => $group->count(),
                'total' => (float) $group->sum('amount'),
            ])
            ->sortBy(['date', 'method', 'receiver'])
            ->values();

        // Members whose current subscription is not fully settled (FR-M5-02):
        // shown so staff can follow up on unpaid subscriptions.
        $unpaidSubscriptions = $this->unpaidSubscriptions($q);

        // Overdue accounts for payment follow-up.
        $overdueInvoices = Invoice::query()
            ->with('member:id,member_number,first_name,last_name,phone')
            ->whereIn('status', ['overdue', 'part_paid', 'issued'])
            ->whereNotNull('due_on')
            ->where('due_on', '<', today())
            ->where('balance', '>', 0)
            ->whereHas('member', $memberQuery)
            ->orderBy('due_on')
            ->limit(25)
            ->get()
            ->map(fn ($invoice) => [
                'id' => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'member_number' => $invoice->member?->member_number,
                'member' => trim(($invoice->member?->first_name ?? '').' '.($invoice->member?->last_name ?? '')),
                'phone' => $invoice->member?->phone,
                'due_on' => $invoice->due_on?->toDateString(),
                'days_overdue' => (int) $invoice->due_on->diffInDays(today()),
                'balance' => (float) $invoice->balance,
                'status' => $invoice->status,
            ])
            ->values();

        return Inertia::render('Reports/Index', [
            'filters' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
                'inactive_days' => $inactiveDays,
                'q' => $q,
            ],
            'attendance' => [
                'total' => $attendanceRecords->count(),
                'unique_members' => $attendanceRecords->pluck('member_id')->unique()->count(),
                'by_status' => $attendanceByStatus,
                'by_trainer' => $attendanceByTrainer,
                'by_session' => $attendanceBySession,
                'top_visitors' => $topVisitors,
                'inactive_members' => $inactiveMembers,
            ],
            'finance' => [
                'invoices_by_status' => $invoices->groupBy('status')->map->count(),
                'billed' => (float) $invoices->sum('total'),
                'collected' => (float) $payments->sum('amount'),
                'outstanding' => (float) Invoice::query()->whereIn('status', ['issued', 'part_paid', 'overdue'])->sum('balance'),
                'overdue_count' => Invoice::query()->where('status', 'overdue')->count(),
                'payments_by_method' => $payments->groupBy('method')->map->count(),
                'collections_by_method' => $payments->groupBy('method')->map(fn ($items) => (float) $items->sum('amount')),
                'reconciliation' => $reconciliation,
                'overdue_invoices' => $overdueInvoices,
                'unpaid_subscriptions' => $unpaidSubscriptions,
            ],
            'auditLogs' => AuditLog::query()->with('user:id,name')->latest()->limit(30)->get(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $type = $request->string('type')->toString() ?: 'attendance';

        return response()->streamDownload(function () use ($type, $from, $to) {
            $output = fopen('php://output', 'w');

            if ($type === 'members') {
                fputcsv($output, ['Member number', 'Name', 'Phone', 'Email', 'Gender', 'Status', 'Joined', 'Plan', 'Membership ends', 'Outstanding balance']);
                Member::query()
                    ->with('currentMembership.ratePlan')
                    ->orderBy('first_name')
                    ->get()
                    ->each(function ($member) use ($output) {
                        fputcsv($output, [
                            $member->member_number,
                            $member->full_name,
                            $member->phone,
                            $member->email,
                            $member->gender,
                            $member->status,
                            $member->joined_on?->toDateString(),
                            $member->currentMembership?->ratePlan?->name,
                            $member->currentMembership?->ends_on?->toDateString(),
                            $member->outstandingBalance(),
                        ]);
                    });
            } elseif ($type === 'invoices') {
                fputcsv($output, ['Invoice number', 'Member number', 'Member', 'Issued', 'Due', 'Period start', 'Period end', 'Total', 'Paid', 'Balance', 'Status']);
                Invoice::query()
                    ->with('member:id,member_number,first_name,last_name')
                    ->whereBetween('issued_on', [$from->toDateString(), $to->toDateString()])
                    ->latest('issued_on')
                    ->get()
                    ->each(function ($invoice) use ($output) {
                        fputcsv($output, [
                            $invoice->invoice_number,
                            $invoice->member?->member_number,
                            trim(($invoice->member?->first_name ?? '').' '.($invoice->member?->last_name ?? '')),
                            $invoice->issued_on?->toDateString(),
                            $invoice->due_on?->toDateString(),
                            $invoice->period_start?->toDateString(),
                            $invoice->period_end?->toDateString(),
                            $invoice->total,
                            $invoice->amount_paid,
                            $invoice->balance,
                            $invoice->status,
                        ]);
                    });
            } elseif ($type === 'payments') {
                fputcsv($output, ['Receipt number', 'Member number', 'Member', 'Method', 'Paid on', 'Amount', 'Reference', 'Status']);
                Payment::query()
                    ->with('member:id,member_number,first_name,last_name')
                    ->where('status', 'confirmed')
                    ->whereBetween('paid_on', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
                    ->latest('paid_on')
                    ->get()
                    ->each(function ($payment) use ($output) {
                        fputcsv($output, [
                            $payment->receipt_number,
                            $payment->member?->member_number,
                            trim(($payment->member?->first_name ?? '').' '.($payment->member?->last_name ?? '')),
                            $payment->method,
                            $payment->paid_on?->toDateString(),
                            $payment->amount,
                            $payment->reference,
                            $payment->status,
                        ]);
                    });
            } elseif ($type === 'reconciliation') {
                fputcsv($output, ['Date', 'Method', 'Received by', 'Status', 'Payments', 'Total']);
                Payment::query()
                    ->with('receiver:id,name')
                    ->whereBetween('paid_on', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
                    ->get()
                    ->groupBy(fn ($payment) => implode('|', [
                        $payment->paid_on?->toDateString(),
                        $payment->method,
                        $payment->receiver?->name ?? '—',
                        $payment->status,
                    ]))
                    ->map(fn ($group) => [
                        'date' => $group->first()->paid_on?->toDateString(),
                        'method' => $group->first()->method,
                        'receiver' => $group->first()->receiver?->name ?? '—',
                        'status' => $group->first()->status,
                        'count' => $group->count(),
                        'total' => (float) $group->sum('amount'),
                    ])
                    ->sortBy(['date', 'method', 'receiver'])
                    ->each(fn ($row) => fputcsv($output, [$row['date'], $row['method'], $row['receiver'], $row['status'], $row['count'], $row['total']]));
            } elseif ($type === 'unpaid_subscriptions') {
                fputcsv($output, ['Member number', 'Member', 'Phone', 'Plan', 'Frequency', 'Membership ends', 'Payment status', 'Outstanding balance']);
                $this->unpaidSubscriptions()->each(function ($row) use ($output) {
                    fputcsv($output, [
                        $row['member_number'],
                        $row['member'],
                        $row['phone'],
                        $row['plan'],
                        $row['frequency'],
                        $row['ends_on'],
                        $row['payment_status'],
                        $row['outstanding'],
                    ]);
                });
            } elseif ($type === 'overdue') {
                fputcsv($output, ['Invoice number', 'Member number', 'Member', 'Phone', 'Due date', 'Days overdue', 'Balance', 'Status']);
                Invoice::query()
                    ->with('member:id,member_number,first_name,last_name,phone')
                    ->whereIn('status', ['overdue', 'part_paid', 'issued'])
                    ->whereNotNull('due_on')
                    ->where('due_on', '<', today())
                    ->where('balance', '>', 0)
                    ->orderBy('due_on')
                    ->get()
                    ->each(function ($invoice) use ($output) {
                        fputcsv($output, [
                            $invoice->invoice_number,
                            $invoice->member?->member_number,
                            trim(($invoice->member?->first_name ?? '').' '.($invoice->member?->last_name ?? '')),
                            $invoice->member?->phone,
                            $invoice->due_on?->toDateString(),
                            (int) $invoice->due_on->diffInDays(today()),
                            $invoice->balance,
                            $invoice->status,
                        ]);
                    });
            } elseif ($type === 'finance') {
                fputcsv($output, ['Metric', 'Value']);
                $invoices = Invoice::query()->whereBetween('issued_on', [$from->toDateString(), $to->toDateString()])->get();
                $payments = Payment::query()->where('status', 'confirmed')->whereBetween('paid_on', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])->get();
                fputcsv($output, ['Billed', $invoices->sum('total')]);
                fputcsv($output, ['Collected', $payments->sum('amount')]);
                fputcsv($output, ['Outstanding', Invoice::query()->whereIn('status', ['issued', 'part_paid', 'overdue'])->sum('balance')]);
                fputcsv($output, ['Overdue invoices', Invoice::query()->where('status', 'overdue')->count()]);
                foreach ($payments->groupBy('method') as $method => $items) {
                    fputcsv($output, ["Payments {$method}", $items->sum('amount')]);
                }
            } elseif ($type === 'audit') {
                fputcsv($output, ['Date', 'User', 'Action', 'Entity', 'Entity ID', 'Reason']);
                AuditLog::query()->with('user:id,name')->whereBetween('created_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])->latest()->get()->each(function ($log) use ($output) {
                    fputcsv($output, [$log->created_at, $log->user?->name, $log->action, $log->entity_type, $log->entity_id, $log->reason]);
                });
            } else {
                fputcsv($output, ['Date', 'Session', 'Member number', 'Member', 'Status', 'Source', 'Marked by', 'Marked at']);
                AttendanceRecord::query()
                    ->whereHas('session', fn ($query) => $query->whereBetween('session_date', [$from->toDateString(), $to->toDateString()]))
                    ->with(['member:id,member_number,first_name,last_name', 'session:id,session_date,name', 'marker:id,name'])
                    ->latest('marked_at')
                    ->get()
                    ->each(function ($record) use ($output) {
                        fputcsv($output, [
                            $record->session?->session_date?->toDateString(),
                            $record->session?->name,
                            $record->member?->member_number,
                            trim(($record->member?->first_name ?? '').' '.($record->member?->last_name ?? '')),
                            $record->status,
                            $record->source,
                            $record->marker?->name,
                            $record->marked_at,
                        ]);
                    });
            }

            fclose($output);
        }, "{$type}-report-{$from->toDateString()}-{$to->toDateString()}.csv", [
            'Content-Type' => 'text/csv',
        ]);
    }

    /** Members with an active subscription that is not fully settled. */
    private function unpaidSubscriptions(string $q = '')
    {
        return Member::query()
            ->whereIn('status', ['active', 'trial'])
            ->whereHas('currentMembership', fn ($q) => $q->where('status', 'active'))
            ->when($q !== '', fn ($query) => $query->where(function ($w) use ($q) {
                $w->where('first_name', 'like', "%{$q}%")
                    ->orWhere('last_name', 'like', "%{$q}%")
                    ->orWhere('member_number', 'like', "%{$q}%");
            }))
            ->with('currentMembership.ratePlan')
            ->orderBy('first_name')
            ->get()
            ->map(function (Member $member) {
                $membership = $member->currentMembership;
                $timing = $membership?->paymentTiming();
                $balance = (float) $member->outstandingBalance();

                $settled = $timing !== null
                    ? in_array($timing['status'], ['paid_in_advance', 'paid_within', 'paid_at_end', 'settled'], true)
                    : $this->unallocatedCredit($member) >= (float) ($membership->agreed_rate ?? 0);

                if ($settled && $balance <= 0) {
                    return null;
                }

                return [
                    'member_number' => $member->member_number,
                    'member' => $member->full_name,
                    'phone' => $member->phone,
                    'plan' => $membership->ratePlan?->name,
                    'frequency' => $membership->frequency,
                    'ends_on' => $membership->ends_on?->toDateString(),
                    'payment_status' => $timing['label'] ?? 'No invoice yet',
                    'outstanding' => $balance,
                ];
            })
            ->filter()
            ->values();
    }

    /** Confirmed payments not yet allocated to any invoice (account credit). */
    private function unallocatedCredit(Member $member): float
    {
        $paid = (float) $member->payments()->where('status', 'confirmed')->sum('amount');
        $allocated = (float) \App\Models\PaymentAllocation::query()
            ->whereHas('payment', fn ($q) => $q->where('member_id', $member->id)->where('status', 'confirmed'))
            ->sum('amount');

        return max(0, $paid - $allocated);
    }

    private function range(Request $request): array
    {
        $to = $request->date('to') ?? now();
        $from = $request->date('from') ?? $to->copy()->startOfMonth();

        return [$from->copy()->startOfDay(), $to->copy()->endOfDay()];
    }
}
