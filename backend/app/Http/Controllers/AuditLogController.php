<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    private const REDACTED_FIELDS = [
        'password',
        'password_confirmation',
        'remember_token',
        'invite_token',
        'qr_token',
        'token',
    ];

    /** System activity log: searchable audit trail with stats & charts. */
    public function index(Request $request): Response
    {
        $query = AuditLog::query()->with('user:id,name,role');

        if ($request->filled('q')) {
            $term = '%'.$request->q.'%';
            $query->where(fn ($q) => $q
                ->where('action', 'like', $term)
                ->orWhere('entity_type', 'like', $term)
                ->orWhere('reason', 'like', $term)
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $term)));
        }
        if ($request->filled('user_id')) {
            $query->where('user_id', $request->user_id);
        }
        if ($request->filled('action')) {
            $query->where(fn ($q) => $q
                ->where('action', $request->action)
                ->orWhere('action', 'like', $request->action.'.%'));
        }
        if ($request->filled('entity')) {
            $entity = $request->entity;
            $query->where(fn ($q) => $q
                ->where('entity_type', $entity)
                ->orWhere('entity_type', 'like', '%\\'.$entity));
        }
        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->from);
        }
        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->to);
        }

        $logs = $query->latest()->paginate(25)->withQueryString()->through(fn (AuditLog $log) => [
            'id' => $log->id,
            'action' => $log->action,
            'action_label' => str_replace(['.', '_'], [' · ', ' '], ucfirst($log->action)),
            'entity_type' => $log->entity_type ? class_basename($log->entity_type) : null,
            'entity_id' => $log->entity_id,
            'user' => $log->user?->name ?? 'System',
            'user_role' => $log->user?->role,
            'reason' => $log->reason,
            'ip' => $log->ip_address,
            'changes' => $this->summarizeChanges($log),
            'created_at' => $log->created_at->format('Y-m-d H:i'),
            'created_label' => $log->created_at->diffForHumans(),
        ]);

        // Stats over the whole table (not just the page).
        $base = AuditLog::query();
        $stats = [
            'total' => (clone $base)->count(),
            'today' => (clone $base)->whereDate('created_at', today())->count(),
            'this_week' => (clone $base)->where('created_at', '>=', now()->startOfWeek())->count(),
            'unique_actors' => (clone $base)->where('created_at', '>=', now()->subDays(30))->whereNotNull('user_id')->distinct('user_id')->count('user_id'),
        ];

        // 14-day activity series.
        $dailyCounts = AuditLog::query()
            ->where('created_at', '>=', today()->subDays(13)->startOfDay())
            ->selectRaw('DATE(created_at) as day, COUNT(*) as count')
            ->groupBy('day')
            ->pluck('count', 'day');

        $series = collect(range(13, 0))->map(function ($i) use ($dailyCounts) {
            $d = today()->subDays($i);
            $key = $d->toDateString();

            return [
                'label' => $d->format('d M'),
                'value' => (int) ($dailyCounts[$key] ?? 0),
            ];
        })->values()->all();

        // Top actions & entity types (grouped in PHP — DB-agnostic for sqlite/mysql).
        $allActions = AuditLog::query()->pluck('action');
        $topActions = $allActions->countBy()->sortDesc()->take(8);

        $entityTypes = AuditLog::query()
            ->whereNotNull('entity_type')
            ->pluck('entity_type')
            ->map(fn ($t) => class_basename($t))
            ->countBy()
            ->sortDesc()
            ->take(10);

        $actors = AuditLog::query()
            ->join('users', 'audit_logs.user_id', '=', 'users.id')
            ->select('users.id', 'users.name')
            ->distinct()
            ->orderBy('users.name')
            ->get()
            ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name]);

        $actionGroups = $allActions
            ->map(fn ($a) => str($a)->before('.')->toString())
            ->countBy()
            ->sortDesc();

        return Inertia::render('Logs/Index', [
            'logs' => $logs,
            'stats' => $stats,
            'series' => $series,
            'topActions' => $topActions,
            'entityTypes' => $entityTypes,
            'actionGroups' => $actionGroups,
            'actors' => $actors,
            'entityTypeOptions' => $entityTypes->keys()->values(),
            'filters' => $request->only(['q', 'user_id', 'action', 'entity', 'from', 'to']),
        ]);
    }

    /** Compact "field: old → new" summary with sensitive fields redacted. */
    private function summarizeChanges(AuditLog $log): array
    {
        $before = (array) ($log->before ?? []);
        $after = (array) ($log->after ?? []);
        $keys = collect(array_keys($before))->merge(array_keys($after))->unique();

        return $keys->take(8)->map(function ($key) use ($before, $after) {
            if (in_array(strtolower((string) $key), self::REDACTED_FIELDS, true)) {
                return [
                    'field' => $key,
                    'from' => '••••••',
                    'to' => '••••••',
                ];
            }

            $old = $before[$key] ?? null;
            $new = $after[$key] ?? null;
            if ($old === $new) {
                return null;
            }

            return [
                'field' => $key,
                'from' => is_array($old) ? json_encode($old) : (string) $old,
                'to' => is_array($new) ? json_encode($new) : (string) $new,
            ];
        })->filter()->values()->all();
    }
}
