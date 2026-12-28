<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 12px;
            color: #1f2937;
            margin: 0;
            padding: 0;
        }
        .header {
            width: 100%;
            border-bottom: 3px solid #312e81;
            padding-bottom: 12px;
            margin-bottom: 20px;
        }
        .header td { vertical-align: top; }
        .gym-name {
            font-size: 22px;
            font-weight: bold;
            color: #312e81;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .gym-meta { font-size: 11px; color: #4b5563; margin-top: 4px; }
        .doc-title {
            font-size: 26px;
            font-weight: bold;
            color: #111827;
            text-align: right;
            text-transform: uppercase;
        }
        .doc-number { text-align: right; font-size: 13px; color: #4b5563; margin-top: 4px; }
        .meta-table { width: 100%; margin-bottom: 18px; }
        .meta-table td { vertical-align: top; width: 50%; }
        .box {
            border: 1px solid #e5e7eb;
            border-radius: 4px;
            padding: 10px 12px;
            margin-bottom: 16px;
        }
        .box-title {
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #6b7280;
            margin-bottom: 6px;
        }
        table.grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        table.grid th {
            background: #f3f4f6;
            border: 1px solid #e5e7eb;
            padding: 7px 8px;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #4b5563;
            text-align: left;
        }
        table.grid td {
            border: 1px solid #e5e7eb;
            padding: 7px 8px;
            vertical-align: top;
        }
        .text-right { text-align: right; }
        .totals { width: 280px; margin-left: auto; }
        .totals td { padding: 5px 8px; }
        .totals .grand {
            font-size: 15px;
            font-weight: bold;
            border-top: 2px solid #312e81;
        }
        .badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 10px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            background: #e5e7eb;
            color: #374151;
        }
        .badge.paid, .badge.sent, .badge.approved { background: #dcfce7; color: #166534; }
        .badge.overdue, .badge.reversed, .badge.failed { background: #fee2e2; color: #991b1b; }
        .badge.part_paid, .badge.queued { background: #fef9c3; color: #854d0e; }
        .badge.issued, .badge.draft { background: #dbeafe; color: #1e40af; }
        .footer {
            margin-top: 30px;
            padding-top: 10px;
            border-top: 1px solid #e5e7eb;
            font-size: 10px;
            color: #6b7280;
            text-align: center;
        }
        .amount-hero {
            font-size: 28px;
            font-weight: bold;
            color: #312e81;
        }
        .notes { font-size: 11px; color: #4b5563; }
        .disclaimer {
            margin-top: 16px;
            padding: 10px;
            background: #f9fafb;
            border-left: 3px solid #9ca3af;
            font-size: 10px;
            color: #4b5563;
            font-style: italic;
        }
    </style>
</head>
<body>
@yield('content')
<div class="footer">
    {{ $gym->name }}@if($gym->phone) · {{ $gym->phone }}@endif
    @if($gym->whatsapp_number) · WhatsApp {{ $gym->whatsapp_number }}@endif
    · Generated {{ now()->format('d M Y H:i') }}
</div>
</body>
</html>
