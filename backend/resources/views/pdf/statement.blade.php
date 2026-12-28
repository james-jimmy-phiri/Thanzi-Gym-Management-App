@extends('pdf.layout')

@section('content')
<table class="header">
    <tr>
        <td style="width: 60%;">
            <div class="gym-name">{{ $gym->name }}</div>
            <div class="gym-meta">
                @if($gym->address){{ $gym->address }}@endif
                @if($gym->city), {{ $gym->city }}@endif
                @if($gym->country){{ ', '.$gym->country }}@endif
                <br>
                @if($gym->phone)Tel: {{ $gym->phone }}@endif
            </div>
        </td>
        <td style="width: 40%;">
            <div class="doc-title">Statement</div>
            <div class="doc-number">{{ $member->member_number }}</div>
        </td>
    </tr>
</table>

<div class="box">
    <div class="box-title">Account holder</div>
    <strong>{{ $member->full_name }}</strong> · Member no: {{ $member->member_number }}<br>
    @if($member->phone)Phone: {{ $member->phone }}@endif
    @if($member->email) · {{ $member->email }}@endif
</div>

<div class="box">
    <div class="box-title">Period</div>
    {{ $filters['from'] ? \Illuminate\Support\Carbon::parse($filters['from'])->format('d M Y') : 'Beginning' }}
    – {{ \Illuminate\Support\Carbon::parse($filters['to'])->format('d M Y') }}
</div>

<table class="grid">
    <thead>
        <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Reference</th>
            <th>Description</th>
            <th class="text-right" style="width: 14%;">Debit</th>
            <th class="text-right" style="width: 14%;">Credit</th>
            <th class="text-right" style="width: 14%;">Balance</th>
        </tr>
    </thead>
    <tbody>
        @php $running = (float) $summary['opening']; @endphp
        <tr>
            <td colspan="4"><em>Opening balance</em></td>
            <td></td><td></td>
            <td class="text-right"><strong>{{ number_format($running, 2) }}</strong></td>
        </tr>
        @forelse($transactions as $transaction)
            @php
                $running += (float) $transaction['debit'] - (float) $transaction['credit'];
                $date = $transaction['date'] instanceof \Illuminate\Support\Carbon
                    ? $transaction['date']->format('d M Y')
                    : ($transaction['date'] ? \Illuminate\Support\Carbon::parse($transaction['date'])->format('d M Y') : '—');
            @endphp
            <tr>
                <td>{{ $date }}</td>
                <td>{{ ucfirst($transaction['type']) }}</td>
                <td>{{ $transaction['reference'] }}</td>
                <td>{{ $transaction['description'] }}</td>
                <td class="text-right">{{ $transaction['debit'] ? number_format((float) $transaction['debit'], 2) : '—' }}</td>
                <td class="text-right">{{ $transaction['credit'] ? number_format((float) $transaction['credit'], 2) : '—' }}</td>
                <td class="text-right"><strong>{{ number_format($running, 2) }}</strong></td>
            </tr>
        @empty
            <tr><td colspan="7">No transactions in this period.</td></tr>
        @endforelse
    </tbody>
</table>

<table class="totals">
    <tr>
        <td>Billed</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $summary['billed'], 2) }}</td>
    </tr>
    <tr>
        <td>Paid</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $summary['paid'], 2) }}</td>
    </tr>
    <tr class="grand">
        <td>Closing balance</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $summary['closing'], 2) }}</td>
    </tr>
</table>
@endsection
