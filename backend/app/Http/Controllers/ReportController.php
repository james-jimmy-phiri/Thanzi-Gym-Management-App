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

        $attendanceRecords = AttendanceRecord::query()
            ->whereHas('session', fn ($query) => $query->whereBetween('session_date', [$from->toDateString(), $to->toDateString()]))
            ->with(['member:id,first_name,last_name,member_number', 'session:id,session_date,name'])
            ->latest('marked_at')
            ->get();

        $attendanceByStatus = $attendanceRecords->groupBy('status')->map->count();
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
            ->with('lastAttendance.session')
            ->orderBy('first_name')
            ->limit(20)
            ->get();

        $invoices = Invoice::query()->whereBetween('issued_on', [$from->toDateString(), $to->toDateString()])->get();
        $payments = Payment::query()->where('status', 'confirmed')->whereBetween('paid_on', [$from->toDateString(), $to->toDateString()])->get();

        return Inertia::render('Reports/Index', [
            'filters' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
                'inactive_days' => $inactiveDays,
            ],
            'attendance' => [
                'total' => $attendanceRecords->count(),
                'unique_members' => $attendanceRecords->pluck('member_id')->unique()->count(),
                'by_status' => $attendanceByStatus,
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

            if ($type === 'finance') {
                fputcsv($output, ['Metric', 'Value']);
                $invoices = Invoice::query()->whereBetween('issued_on', [$from->toDateString(), $to->toDateString()])->get();
                $payments = Payment::query()->where('status', 'confirmed')->whereBetween('paid_on', [$from->toDateString(), $to->toDateString()])->get();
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

    private function range(Request $request): array
    {
        $to = $request->date('to') ?? now();
        $from = $request->date('from') ?? $to->copy()->startOfMonth();

        return [$from->copy()->startOfDay(), $to->copy()->endOfDay()];
    }
}
