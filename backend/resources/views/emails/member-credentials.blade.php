<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Your {{ $gymName }} login credentials</title>
</head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
            <td align="center">
                <table width="540" cellpadding="0" cellspacing="0" style="max-width:540px;width:100%;background:#ffffff;border-radius:12px;border:1px solid #e4e4e7;overflow:hidden;">
                    <tr>
                        <td style="background:#18181b;padding:24px 32px;color:#ffffff;">
                            <p style="margin:0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#a3e635;font-weight:700;">
                                {{ $gymName }}
                            </p>
                            <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">
                                Welcome to {{ $gymName }}
                            </h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:28px 32px;">
                            <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">
                                Hi {{ $memberName }},
                            </p>
                            <p style="margin:0 0 18px;font-size:15px;line-height:1.5;">
                                Your member account is ready. Use the temporary credentials below to sign in — you will be asked to change your password before accessing your dashboard.
                            </p>

                            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:22px;">
                                <tr>
                                    <td style="padding:14px 18px;font-size:14px;line-height:1.7;">
                                        <div><strong>Sign-in email:</strong> {{ $email }}</div>
                                        <div><strong>Default password:</strong> <code style="background:#e2e8f0;padding:2px 6px;border-radius:4px;font-family:monospace;">{{ $defaultPassword }}</code></div>
                                    </td>
                                </tr>
                            </table>

                            <table cellpadding="0" cellspacing="0" style="margin:24px 0;">
                                <tr>
                                    <td align="center" style="background:#65a30d;border-radius:8px;">
                                        <a href="{{ $loginUrl }}" style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                                            Sign in &amp; set password
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#52525b;">
                                Or copy and paste this link into your browser:<br>
                                <a href="{{ $loginUrl }}" style="color:#4d7c0f;word-break:break-all;">{{ $loginUrl }}</a>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:16px 32px;background:#fafafa;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;">
                            Keep your password private. If you did not expect this email, contact the front desk.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
