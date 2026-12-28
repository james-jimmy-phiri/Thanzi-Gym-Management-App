<?php

namespace App\Http\Controllers;

use App\Models\AttendanceRecord;
use App\Models\AuditLog;
use App\Models\GymProfile;
use App\Models\Member;
use App\Models\ProgressEntry;
use App\Models\ProgressGoal;
use App\Models\ProgressReport;
use App\Services\MessageService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class ProgressReportController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'period_type' => ['required', Rule::in(['weekly', 'monthly'])],
            'period_start' => ['required', 'date'],
            'trainer_comment' => ['nullable', 'string'],
        ]);

        $member = Member::query()->findOrFail($data['member_id']);
        $start = Carbon::parse($data['period_start'])->startOfDay();
        $end = $data['period_type'] === 'weekly'
            ? $start->copy()->addDays(6)->endOfDay()
            : $start->copy()->addMonth()->subDay()->endOfDay();

        $attendance = AttendanceRecord::query()
            ->where('member_id', $member->id)
            ->whereHas('session', fn ($query) => $query->whereBetween('session_date', [$start->toDateString(), $end->toDateString()]))
            ->get();

        $entries = ProgressEntry::query()
            ->where('member_id', $member->id)
            ->whereBetween('measured_on', [$start->toDateString(), $end->toDateString()])
            ->with('trainer:id,name')
            ->latest('measured_on')
            ->get();

        $goals = ProgressGoal::query()
            ->where('member_id', $member->id)
            ->get();

        $report = ProgressReport::query()->create([
            'member_id' => $member->id,
            'period_type' => $data['period_type'],
            'period_start' => $start->toDateString(),
            'period_end' => $end->toDateString(),
            'compiled_data' => [
                'attendance' => [
                    'total' => $attendance->count(),
                    'present' => $attendance->where('status', 'present')->count(),
                    'late' => $attendance->where('status', 'late')->count(),
                    'absent' => $attendance->where('status', 'absent')->count(),
                    'excused' => $attendance->where('status', 'excused')->count(),
                ],
                'progress_entries' => $entries,
                'goals' => $goals,
                'disclaimer' => 'This report is an informational fitness record and is not medical advice.',
            ],
            'trainer_comment' => $data['trainer_comment'] ?? null,
            'status' => 'draft',
        ]);

        AuditLog::record('progress_report.created', ProgressReport::class, $report->id, null, $report->toArray());

        return back()->with('success', 'Progress report draft created.');
    }

    public function pdf(Request $request, ProgressReport $report)
    {
        $report->load('member');

        return Pdf::loadView('pdf.progress-report', [
            'gym' => GymProfile::current(),
            'report' => $report,
        ])->download(sprintf('progress-report-%s-%s.pdf', $report->member->member_number, $report->period_end->toDateString()));
    }

    public function approve(Request $request, ProgressReport $report): RedirectResponse
    {
        abort_unless($report->status === 'draft', 422, 'Only draft reports can be approved.');

        $data = $request->validate([
            'trainer_comment' => ['nullable', 'string'],
        ]);

        $before = $report->toArray();
        $report->update([
            'status' => 'approved',
            'trainer_comment' => $data['trainer_comment'] ?? $report->trainer_comment,
            'reviewed_by' => $request->user()->id,
            'approved_at' => now(),
        ]);
        AuditLog::record('progress_report.approved', ProgressReport::class, $report->id, $before, $report->fresh()->toArray());

        return back()->with('success', 'Progress report approved.');
    }

    public function send(Request $request, ProgressReport $report, MessageService $messages): RedirectResponse
    {
        abort_unless($report->status === 'approved', 422, 'Approve the report before sending.');

        $report->loadMissing('member');
        $member = $report->member;
        $gym = GymProfile::current();

        $body = $messages->renderTemplate('progress_report', [
            'name' => $member->first_name,
            'period_type' => $report->period_type,
            'period_start' => $report->period_start->toDateString(),
            'period_end' => $report->period_end->toDateString(),
            'gym_name' => $gym->name,
            'gym_contact' => $gym->phone ?: $gym->whatsapp_number,
        ]) ?? "Hello {$member->first_name}, your {$report->period_type} progress report ({$report->period_start->toDateString()} to {$report->period_end->toDateString()}) is ready. — {$gym->name}";

        $messages->queue([
            'member_id' => $member->id,
            'channel' => 'whatsapp',
            'type' => 'progress_report',
            'recipient' => $member->phone,
            'body' => $body,
            'document_type' => ProgressReport::class,
            'document_id' => $report->id,
            'sent_by' => $request->user()->id,
        ]);

        $report->update(['status' => 'sent']);
        AuditLog::record('progress_report.sent', ProgressReport::class, $report->id, null, ['status' => 'sent']);

        return back()->with('success', 'Progress report queued for WhatsApp delivery.');
    }
}
