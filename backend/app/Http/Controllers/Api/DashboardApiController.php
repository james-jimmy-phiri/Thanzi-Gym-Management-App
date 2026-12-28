<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\ProgressReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;

class DashboardApiController extends Controller
{
    private const CHECK_IN_ROLES = ['admin', 'owner', 'manager', 'reception', 'trainer'];

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user->isMember(), 403, 'Members should use the client dashboard endpoint.');

        $from = ($request->date('from') ?? now()->startOfMonth())->copy()->startOfDay();
        $to = ($request->date('to') ?? now())->copy()->endOfDay();
        if ($from->gt($to)) {
            [$from, $to] = [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
        }

        $range = $request->string('range')->toString();
        $range = in_array($range, ['day', 'week', 'month'], true) ? $range : 'week';

        $canSeeFinance = $user->canAccessFinance();
        $canBill = $user->hasRole('admin', 'owner', 'manager', 'reception');
        $canCheckIn = $user->hasRole(...self::CHECK_IN_ROLES);

        $roleProfile = match (true) {
            $user->hasRole('admin', 'owner') => 'owner',
            $user->hasRole('manager') => 'manager',
            $user->hasRole('reception') => 'reception',
            $user->hasRole('trainer') => 'trainer',
            $user->hasRole('cashier') => 'cashier',
            default => 'auditor',
        };

        $trainerScoped = $user->isTrainer()
            && ! $user->hasRole('admin', 'owner', 'manager', 'reception', 'cashier', 'auditor');

        $canViewOperations = $user->hasRole('admin', 'owner', 'manager', 'reception', 'trainer', 'auditor');
        $canViewSubscriptions = $user->hasRole('admin', 'owner', 'manager', 'reception', 'auditor');
        $canViewProgress = $user->hasRole('admin', 'owner', 'manager', 'trainer');

        $trainerScope = fn ($query) => $query->when($trainerScoped, function ($q) use ($user) {
            $q->where(function ($inner) use ($user) {
                $inner->where('assigned_trainer_id', $user->id)
                    ->orWhereNull('assigned_trainer_id');
            });
        });

        $clients = $trainerScope(Member::query()->whereNotIn('status', ['archived']));

        $todayRecords = AttendanceRecord::query()
            ->whereHas('session', fn ($q) => $q->whereDate('session_date', today()))
            ->when($trainerScoped, fn ($q) => $q->whereHas('member', fn ($m) => $trainerScope($m)));

        $todayBreakdown = [
            'present' => (clone $todayRecords)->where('status', 'present')->count(),
            'late' => (clone $todayRecords)->where('status', 'late')->count(),
            'absent' => (clone $todayRecords)->where('status', 'absent')->count(),
            'excused' => (clone $todayRecords)->where('status', 'excused')->count(),
        ];

        $stats = [
            'registered' => (clone $clients)->count(),
            'active' => (clone $clients)->where('status', 'active')->count(),
            'trial' => (clone $clients)->where('status', 'trial')->count(),
            'new' => (clone $clients)->whereBetween('joined_on', [$from->toDateString(), $to->toDateString()])->count(),
            'expired' => (clone $trainerScope(Member::query()))->where('status', 'expired')->count(),
            'attendance_today' => $todayBreakdown['present'] + $todayBreakdown['late'],
            'checked_out_today' => array_sum($todayBreakdown),
            'expiring_14d' => (clone $trainerScope(Member::query()))
                ->whereHas('currentMembership', function ($query) {
                    $query->where('status', 'active')
                        ->whereNotNull('ends_on')
                        ->whereBetween('ends_on', [today(), today()->addDays(14)]);
                })
                ->count(),
        ];

        if ($canViewProgress && Schema::hasTable('progress_reports')) {
            $stats['draft_reports'] = ProgressReport::query()
                ->where('status', 'draft')
                ->when($trainerScoped, fn ($q) => $q->whereHas('member', fn ($m) => $trainerScope($m)))
                ->count();
        }

        if ($canSeeFinance) {
            $billed = (float) Invoice::query()
                ->where('status', '!=', 'cancelled')
                ->whereBetween('issued_on', [$from->toDateString(), $to->toDateString()])
                ->sum('total');
            $collected = (float) Payment::query()
                ->where('status', 'confirmed')
                ->whereBetween('paid_on', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
                ->sum('amount');

            $stats += [
                'billed' => $billed,
                'collected' => $collected,
                'outstanding' => (float) Invoice::query()->whereIn('status', ['issued', 'part_paid', 'overdue'])->sum('balance'),
                'overdue' => Invoice::query()->where('status', 'overdue')->count(),
                'collection_rate' => $billed > 0 ? round(min(100, ($collected / $billed) * 100)) : 0,
            ];
        }

        $recentMembers = $trainerScope(
            Member::query()
                ->with(['currentMembership.ratePlan', 'lastAttendance.session'])
                ->latest()
                ->limit(12)
        )->get()->map(fn (Member $m) => [
            'id' => $m->id,
            'member_number' => $m->member_number,
            'name' => $m->full_name,
            'phone' => $m->phone,
            'status' => $m->status,
            'plan' => $m->currentMembership?->ratePlan?->name,
            'ends_on' => $m->currentMembership?->ends_on?->toDateString(),
            'last_visit' => $m->lastAttendance?->session?->session_date?->toDateString()
                ?? $m->lastAttendance?->marked_at?->toDateString(),
        ])->values()->all();

        $expiring = $trainerScope(
            Member::query()
                ->whereHas('currentMembership', function ($query) {
                    $query->where('status', 'active')
                        ->whereNotNull('ends_on')
                        ->whereBetween('ends_on', [today(), today()->addDays(14)]);
                })
                ->with('currentMembership.ratePlan')
                ->orderBy(
                    Membership::query()
                        ->select('ends_on')
                        ->whereColumn('memberships.member_id', 'members.id')
                        ->where('status', 'active')
                        ->latest('id')
                        ->limit(1)
                )
                ->limit(8)
        )->get()->map(function (Member $m) {
            $endsOn = $m->currentMembership?->ends_on;

            return [
                'id' => $m->id,
                'member_number' => $m->member_number,
                'name' => $m->full_name,
                'plan' => $m->currentMembership?->ratePlan?->name,
                'ends_on' => $endsOn?->toDateString(),
                'days_left' => $endsOn
                    ? (int) floor((strtotime($endsOn->toDateString()) - strtotime(today()->toDateString())) / 86400)
                    : null,
            ];
        })->values()->all();

        $subscriptions = $canViewSubscriptions
            ? Membership::query()
                ->selectRaw('status, COUNT(*) as total')
                ->groupBy('status')
                ->pluck('total', 'status')
                ->map(fn ($total, $status) => [
                    'name' => str($status)->replace('_', ' ')->title()->toString(),
                    'value' => (int) $total,
                    'status' => $status,
                ])
                ->values()
                ->all()
            : [];

        if ($canViewSubscriptions) {
            $noPlan = Member::query()
                ->whereIn('status', ['active', 'trial'])
                ->whereDoesntHave('currentMembership')
                ->count();
            if ($noPlan > 0) {
                $subscriptions[] = ['name' => 'No active plan', 'value' => $noPlan, 'status' => 'none'];
            }
        }

        $planBreakdown = $canViewSubscriptions
            ? Membership::query()
                ->join('rate_plans', 'memberships.rate_plan_id', '=', 'rate_plans.id')
                ->where('memberships.status', 'active')
                ->selectRaw('rate_plans.name as name, COUNT(*) as value')
                ->groupBy('rate_plans.name')
                ->orderByDesc('value')
                ->limit(6)
                ->get()
                ->map(fn ($row) => ['name' => $row->name, 'value' => (int) $row->value])
                ->all()
            : [];

        $activity = AuditLog::query()
            ->with('user:id,name')
            ->when($roleProfile === 'cashier', fn ($q) => $q->where(function ($inner) {
                $inner->where('action', 'like', 'payment.%')
                    ->orWhere('action', 'like', 'invoice.%')
                    ->orWhere('action', 'like', 'plan.%');
            }))
            ->when($roleProfile === 'trainer', fn ($q) => $q->where(function ($inner) {
                $inner->where('action', 'like', 'attendance.%')
                    ->orWhere('action', 'like', 'progress_report.%')
                    ->orWhere('action', 'like', 'member.%');
            }))
            ->when($roleProfile === 'reception', fn ($q) => $q->where(function ($inner) {
                $inner->where('action', 'like', 'member.%')
                    ->orWhere('action', 'like', 'attendance.%')
                    ->orWhere('action', 'like', 'invoice.%')
                    ->orWhere('action', 'like', 'payment.%');
            }))
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'action_key' => $log->action,
                'action' => str($log->action)->replace('.', ' ')->replace('_', ' ')->title()->toString(),
                'user' => $log->user?->name ?? 'System',
                'entity' => class_basename((string) $log->entity_type),
                'target' => is_array($log->after) ? ($log->after['member_name'] ?? $log->after['invoice_number'] ?? $log->after['receipt_number'] ?? null) : null,
                'at' => $log->created_at?->diffForHumans(),
            ])
            ->all();

        $overdueInvoices = $canSeeFinance
            ? Invoice::query()
                ->with('member:id,first_name,last_name,member_number')
                ->whereIn('status', ['overdue', 'part_paid'])
                ->where('balance', '>', 0)
                ->orderBy('due_on')
                ->limit(6)
                ->get()
                ->map(fn (Invoice $inv) => [
                    'id' => $inv->id,
                    'invoice_number' => $inv->invoice_number,
                    'member_name' => $inv->member?->full_name ?? 'Member',
                    'balance' => (float) $inv->balance,
                    'due_on' => $inv->due_on?->toDateString(),
                    'status' => $inv->status,
                ])
                ->all()
            : [];

        $pendingReports = ($canViewProgress && Schema::hasTable('progress_reports'))
            ? ProgressReport::query()
                ->with('member:id,first_name,last_name')
                ->where('status', 'draft')
                ->when($trainerScoped, fn ($q) => $q->whereHas('member', fn ($m) => $trainerScope($m)))
                ->latest()
                ->limit(6)
                ->get()
                ->map(fn (ProgressReport $report) => [
                    'id' => $report->id,
                    'member_name' => $report->member?->full_name ?? 'Member',
                    'period_type' => $report->period_type,
                    'period_end' => $report->period_end?->toDateString(),
                ])
                ->all()
            : [];

        return response()->json([
            'gym' => GymProfile::current()->only(['name', 'currency']),
            'role_profile' => $roleProfile,
            'trainer_scoped' => $trainerScoped,
            'can_check_in' => $canCheckIn,
            'can_see_finance' => $canSeeFinance,
            'can_bill' => $canBill,
            'can_view_operations' => $canViewOperations,
            'can_view_subscriptions' => $canViewSubscriptions,
            'can_view_progress' => $canViewProgress,
            'range' => $range,
            'stats' => $stats,
            'today_breakdown' => $todayBreakdown,
            'attendance_series' => $canViewOperations
                ? $this->attendanceSeries($range, $trainerScoped, $user->id)
                : [],
            'revenue_series' => $canSeeFinance ? $this->revenueSeries($range) : [],
            'subscriptions' => $subscriptions,
            'plan_breakdown' => $planBreakdown,
            'recent_members' => $recentMembers,
            'expiring' => $expiring,
            'overdue_invoices' => $overdueInvoices,
            'pending_reports' => $pendingReports,
            'activity' => $activity,
        ]);
    }

    private function attendanceSeries(string $range, bool $trainerScoped, int $userId): array
    {
        return match ($range) {
            'day' => $this->attendanceByHour($trainerScoped, $userId),
            'month' => $this->attendanceByDay(30, $trainerScoped, $userId),
            default => $this->attendanceByDay(7, $trainerScoped, $userId),
        };
    }

    private function attendanceByDay(int $days, bool $trainerScoped, int $userId): array
    {
        $start = today()->subDays($days - 1);

        $counts = AttendanceRecord::query()
            ->join('attendance_sessions', 'attendance_records.attendance_session_id', '=', 'attendance_sessions.id')
            ->when($trainerScoped, function ($q) use ($userId) {
                $q->join('members', 'attendance_records.member_id', '=', 'members.id')
                    ->where(function ($inner) use ($userId) {
                        $inner->where('members.assigned_trainer_id', $userId)
                            ->orWhereNull('members.assigned_trainer_id');
                    });
            })
            ->whereIn('attendance_records.status', ['present', 'late'])
            ->whereBetween('attendance_sessions.session_date', [$start, today()])
            ->selectRaw('attendance_sessions.session_date as day, COUNT(*) as total')
            ->groupBy('day')
            ->pluck('total', 'day');

        return collect(range($days - 1, 0))->map(function ($i) use ($counts, $days) {
            $date = today()->subDays($i);

            return [
                'label' => $days > 14 ? $date->format('d M') : $date->format('D'),
                'value' => (int) ($counts[$date->toDateString()] ?? 0),
            ];
        })->values()->all();
    }

    private function attendanceByHour(bool $trainerScoped, int $userId): array
    {
        $times = AttendanceRecord::query()
            ->join('attendance_sessions', 'attendance_records.attendance_session_id', '=', 'attendance_sessions.id')
            ->when($trainerScoped, function ($q) use ($userId) {
                $q->join('members', 'attendance_records.member_id', '=', 'members.id')
                    ->where(function ($inner) use ($userId) {
                        $inner->where('members.assigned_trainer_id', $userId)
                            ->orWhereNull('members.assigned_trainer_id');
                    });
            })
            ->whereIn('attendance_records.status', ['present', 'late'])
            ->whereDate('attendance_sessions.session_date', today())
            ->pluck('attendance_records.marked_at');

        $counts = array_fill(0, 24, 0);
        foreach ($times as $time) {
            if ($time) {
                $counts[(int) Carbon::parse($time)->format('G')]++;
            }
        }

        return collect(range(5, 22))->map(fn ($hour) => [
            'label' => sprintf('%02d:00', $hour),
            'value' => $counts[$hour],
        ])->values()->all();
    }

    private function revenueSeries(string $range): array
    {
        if ($range === 'month') {
            return collect(range(5, 0))->map(function ($monthsAgo) {
                $start = today()->subMonths($monthsAgo)->startOfMonth();
                $end = $start->copy()->endOfMonth();

                return [
                    'label' => $start->format('M'),
                    'billed' => (float) Invoice::query()->where('status', '!=', 'cancelled')->whereBetween('issued_on', [$start, $end])->sum('total'),
                    'collected' => (float) Payment::query()->where('status', 'confirmed')->whereBetween('paid_on', [$start, $end])->sum('amount'),
                ];
            })->values()->all();
        }

        $days = $range === 'day' ? 1 : 7;
        $start = today()->subDays($days - 1);

        $billedByDay = Invoice::query()
            ->where('status', '!=', 'cancelled')
            ->whereBetween('issued_on', [$start, today()])
            ->selectRaw('issued_on as day, SUM(total) as total')
            ->groupBy('day')
            ->pluck('total', 'day');

        $collectedByDay = Payment::query()
            ->where('status', 'confirmed')
            ->whereBetween('paid_on', [$start, today()->endOfDay()])
            ->selectRaw('DATE(paid_on) as day, SUM(amount) as total')
            ->groupBy('day')
            ->pluck('total', 'day');

        return collect(range($days - 1, 0))->map(function ($i) use ($billedByDay, $collectedByDay) {
            $date = today()->subDays($i);
            $key = $date->toDateString();

            return [
                'label' => $date->format('D'),
                'billed' => (float) ($billedByDay[$key] ?? 0),
                'collected' => (float) ($collectedByDay[$key] ?? 0),
            ];
        })->values()->all();
    }
}
