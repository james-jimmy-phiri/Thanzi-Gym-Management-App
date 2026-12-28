@extends('pdf.layout')

@section('content')
@php
    $data = $report->compiled_data ?? [];
    $attendance = $data['attendance'] ?? [];
    $entries = $data['progress_entries'] ?? [];
    $goals = $data['goals'] ?? [];
@endphp

<table class="header">
    <tr>
        <td style="width: 60%;">
            <div class="gym-name">{{ $gym->name }}</div>
            <div class="gym-meta">
                @if($gym->address){{ $gym->address }}@endif
                @if($gym->city), {{ $gym->city }}@endif
                @if($gym->country){{ ', '.$gym->country }}@endif
            </div>
        </td>
        <td style="width: 40%;">
            <div class="doc-title">Progress Report</div>
            <div class="doc-number">{{ ucfirst($report->period_type) }} · {{ $report->period_start->format('d M Y') }} – {{ $report->period_end->format('d M Y') }}</div>
            <div class="doc-number"><span class="badge {{ $report->status }}">{{ str_replace('_', ' ', $report->status) }}</span></div>
        </td>
    </tr>
</table>

<div class="box">
    <div class="box-title">Client</div>
    <strong>{{ $report->member->full_name }}</strong> · Member no: {{ $report->member->member_number }}<br>
    Report period: {{ $report->period_start->format('d M Y') }} – {{ $report->period_end->format('d M Y') }}
    @if($report->approved_at) · Approved {{ $report->approved_at->format('d M Y') }}@endif
</div>

<div class="box">
    <div class="box-title">Attendance summary</div>
    Total sessions: {{ $attendance['total'] ?? 0 }} ·
    Present: {{ $attendance['present'] ?? 0 }} ·
    Late: {{ $attendance['late'] ?? 0 }} ·
    Absent: {{ $attendance['absent'] ?? 0 }} ·
    Excused: {{ $attendance['excused'] ?? 0 }}
</div>

@if(count($goals) > 0)
    <div class="box">
        <div class="box-title">Goals</div>
        <table class="grid" style="margin-bottom: 0;">
            <thead>
                <tr>
                    <th>Goal</th>
                    <th>Baseline</th>
                    <th>Target</th>
                    <th>Target date</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                @foreach($goals as $goal)
                    <tr>
                        <td>{{ $goal['goal'] ?? '' }}</td>
                        <td>{{ $goal['baseline'] ?? '—' }}</td>
                        <td>{{ $goal['target'] ?? '—' }}</td>
                        <td>{{ isset($goal['target_on']) && $goal['target_on'] ? \Illuminate\Support\Carbon::parse($goal['target_on'])->format('d M Y') : '—' }}</td>
                        <td>{{ $goal['status'] ?? '—' }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
@endif

@if(count($entries) > 0)
    <div class="box">
        <div class="box-title">Measurements</div>
        <table class="grid" style="margin-bottom: 0;">
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Metric</th>
                    <th>Value</th>
                    <th>Unit</th>
                    <th>Notes</th>
                </tr>
            </thead>
            <tbody>
                @foreach($entries as $entry)
                    <tr>
                        <td>{{ isset($entry['measured_on']) && $entry['measured_on'] ? \Illuminate\Support\Carbon::parse($entry['measured_on'])->format('d M Y') : '—' }}</td>
                        <td>{{ str_replace('_', ' ', $entry['metric'] ?? '') }}</td>
                        <td>{{ $entry['value'] ?? '—' }}</td>
                        <td>{{ $entry['unit'] ?? '—' }}</td>
                        <td>{{ $entry['notes'] ?? '' }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
@endif

@if($report->trainer_comment)
    <div class="box">
        <div class="box-title">Coach comment</div>
        <div class="notes">{{ $report->trainer_comment }}</div>
    </div>
@endif

<div class="disclaimer">
    {{ $data['disclaimer'] ?? 'This report is an informational fitness record and is not medical advice.' }}
</div>
@endsection
