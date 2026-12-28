<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:32px 16px;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#2b313b;line-height:1.6;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e8ec;">
        <tr>
            <td style="background:#543996;padding:24px 32px;color:#ffffff;">
                <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;">Member Portal Invitation</p>
                <h1 style="margin:6px 0 0;font-size:22px;font-weight:700;">{{ $gym->name ?? 'Thanzi Gym' }}</h1>
            </td>
        </tr>
        <tr>
            <td style="padding:28px 32px;">
                <h2 style="margin:0 0 12px;font-size:18px;color:#2b313b;">You've been invited to join!</h2>
                <p style="margin:0 0 16px;font-size:14px;color:#4b5563;">
                    {{ $gym->name ?? 'Thanzi Gym' }} invited <strong>{{ $inviteeEmail }}</strong> to activate a member account.
                    You'll set your password first, then complete your profile to access your digital check-in pass.
                </p>
                <p style="margin:24px 0;text-align:center;">
                    <a href="{{ $inviteUrl }}"
                       style="display:inline-block;background:#543996;color:#ffffff;padding:13px 28px;border-radius:10px;text-decoration:none;font-size:14px;font-weight:600;">
                        Set password &amp; join
                    </a>
                </p>
                <p style="margin:0;font-size:12px;color:#67707e;">
                    Or paste this link into your browser:<br>
                    <a href="{{ $inviteUrl }}" style="color:#543996;word-break:break-all;">{{ $inviteUrl }}</a>
                </p>
            </td>
        </tr>
        <tr>
            <td style="padding:16px 32px;background:#f7f8fa;border-top:1px solid #e5e8ec;font-size:12px;color:#8f98a6;">
                If you weren't expecting this invitation, you can safely ignore this email.
            </td>
        </tr>
    </table>
</body>
</html>
