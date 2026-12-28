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
            <div class="doc-title">Receipt</div>
            <div class="doc-number">{{ $payment->receipt_number }}</div>
            <div class="doc-number"><span class="badge {{ $payment->status }}">{{ str_replace('_', ' ', $payment->status) }}</span></div>
        </td>
    </tr>
</table>

@if($payment->status === 'reversed')
    <div class="box" style="border-color: #fca5a5; background: #fef2f2;">
        <strong style="color: #991b1b;">This receipt has been reversed.</strong>
        @if($payment->reversal_reason) Reason: {{ $payment->reversal_reason }}@endif
    </div>
@endif

<table class="meta-table">
    <tr>
        <td>
            <div class="box">
                <div class="box-title">Received from</div>
                <strong>{{ $payment->member->full_name }}</strong><br>
                Member no: {{ $payment->member->member_number }}<br>
                @if($payment->member->phone)Phone: {{ $payment->member->phone }}@endif
            </div>
        </td>
        <td>
            <div class="box">
                <div class="box-title">Payment details</div>
                Date: {{ $payment->paid_on->format('d M Y H:i') }}<br>
                Method: {{ ucfirst(str_replace('_', ' ', $payment->method)) }}<br>
                Reference: {{ $payment->reference ?? '—' }}<br>
                Received by: {{ $payment->receiver?->name ?? '—' }}
            </div>
        </td>
    </tr>
</table>

<div class="box" style="text-align: center;">
    <div class="box-title">Amount received</div>
    <div class="amount-hero">{{ $gym->currency }} {{ number_format((float) $payment->amount, 2) }}</div>
</div>

@if($payment->allocations->isNotEmpty())
    <div class="box">
        <div class="box-title">Applied to invoices</div>
        <table class="grid" style="margin-bottom: 0;">
            <thead>
                <tr>
                    <th>Invoice</th>
                    <th class="text-right" style="width: 20%;">Amount</th>
                </tr>
            </thead>
            <tbody>
                @foreach($payment->allocations as $allocation)
                    <tr>
                        <td>{{ $allocation->invoice?->invoice_number ?? 'Invoice #'.$allocation->invoice_id }}</td>
                        <td class="text-right">{{ number_format((float) $allocation->amount, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
@endif

@if($payment->notes)
    <div class="box">
        <div class="box-title">Notes</div>
        <div class="notes">{{ $payment->notes }}</div>
    </div>
@endif
@endsection
