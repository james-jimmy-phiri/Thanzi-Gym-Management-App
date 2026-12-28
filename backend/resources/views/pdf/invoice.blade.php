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
                @if($gym->email) · {{ $gym->email }}@endif
            </div>
        </td>
        <td style="width: 40%;">
            <div class="doc-title">Invoice</div>
            <div class="doc-number">{{ $invoice->invoice_number }}</div>
            <div class="doc-number"><span class="badge {{ $invoice->status }}">{{ str_replace('_', ' ', $invoice->status) }}</span></div>
        </td>
    </tr>
</table>

<table class="meta-table">
    <tr>
        <td>
            <div class="box">
                <div class="box-title">Billed to</div>
                <strong>{{ $invoice->member->full_name }}</strong><br>
                Member no: {{ $invoice->member->member_number }}<br>
                @if($invoice->member->phone)Phone: {{ $invoice->member->phone }}@endif
                @if($invoice->member->email)<br>Email: {{ $invoice->member->email }}@endif
            </div>
        </td>
        <td>
            <div class="box">
                <div class="box-title">Invoice details</div>
                Issued: {{ $invoice->issued_on?->format('d M Y') ?? '—' }}<br>
                Period: {{ $invoice->period_start->format('d M Y') }} – {{ $invoice->period_end->format('d M Y') }}<br>
                Due date: <strong>{{ $invoice->due_on->format('d M Y') }}</strong>
            </div>
        </td>
    </tr>
</table>

<table class="grid">
    <thead>
        <tr>
            <th>Description</th>
            <th style="width: 8%;">Qty</th>
            <th style="width: 15%;" class="text-right">Rate</th>
            <th style="width: 15%;" class="text-right">Amount</th>
        </tr>
    </thead>
    <tbody>
        @forelse($invoice->lines as $line)
            <tr>
                <td>{{ $line->description }}</td>
                <td>{{ $line->quantity }}</td>
                <td class="text-right">{{ number_format((float) $line->rate, 2) }}</td>
                <td class="text-right">{{ number_format((float) $line->amount, 2) }}</td>
            </tr>
        @empty
            <tr><td colspan="4">No line items.</td></tr>
        @endforelse
    </tbody>
</table>

<table class="totals">
    <tr>
        <td>Subtotal</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $invoice->subtotal, 2) }}</td>
    </tr>
    <tr>
        <td>Discount</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $invoice->discount, 2) }}</td>
    </tr>
    <tr class="grand">
        <td>Total</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $invoice->total, 2) }}</td>
    </tr>
    <tr>
        <td>Paid</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $invoice->amount_paid, 2) }}</td>
    </tr>
    <tr class="grand">
        <td>Balance due</td>
        <td class="text-right">{{ $gym->currency }} {{ number_format((float) $invoice->balance, 2) }}</td>
    </tr>
</table>

@if($invoice->allocations->isNotEmpty())
    <div class="box" style="margin-top: 10px;">
        <div class="box-title">Payments applied</div>
        <table class="grid" style="margin-bottom: 0;">
            <thead>
                <tr>
                    <th>Receipt</th>
                    <th>Date</th>
                    <th>Method</th>
                    <th class="text-right" style="width: 20%;">Amount</th>
                </tr>
            </thead>
            <tbody>
                @foreach($invoice->allocations as $allocation)
                    <tr>
                        <td>{{ $allocation->payment?->receipt_number ?? '—' }}</td>
                        <td>{{ $allocation->payment?->paid_on?->format('d M Y') ?? '—' }}</td>
                        <td>{{ $allocation->payment ? ucfirst(str_replace('_', ' ', $allocation->payment->method)) : '—' }}</td>
                        <td class="text-right">{{ number_format((float) $allocation->amount, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
@endif

@if($invoice->notes)
    <div class="box">
        <div class="box-title">Notes</div>
        <div class="notes">{{ $invoice->notes }}</div>
    </div>
@endif
@endsection
