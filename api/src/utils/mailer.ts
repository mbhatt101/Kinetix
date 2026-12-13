import nodemailer from 'nodemailer';

export type OtpPurpose = 'LOGIN' | 'RESET_PASSWORD';

interface SendOtpEmailParams {
  to: string;
  name: string;
  otp: string;
  purpose: OtpPurpose;
}

/**
 * Sends an OTP email via SMTP when configured, or logs to console in local dev.
 */
export async function sendOtpEmail({ to, name, otp, purpose }: SendOtpEmailParams): Promise<void> {
  const isReset = purpose === 'RESET_PASSWORD';
  const subject = isReset
    ? 'Kinetix HR — Password Reset Code'
    : 'Kinetix HR — Your Sign-In Verification Code';

  const actionLabel = isReset ? 'reset your password' : 'sign in to your Kinetix HR account';
  const text = [
    `Hi ${name},`,
    '',
    `Use the following 6-digit code to ${actionLabel}:`,
    '',
    `    ${otp}`,
    '',
    'This code expires in 10 minutes. If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">Kinetix HR</h2>
      <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">Hi ${name},</p>
      <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">Use the following 6-digit code to ${actionLabel}:</p>
      <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #4f46e5; margin-bottom: 16px;">
        ${otp}
      </div>
      <p style="margin: 0; font-size: 12px; color: #64748b;">
        This code expires in 10 minutes. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  `;

  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    if (!process.env.VITEST && process.env.NODE_ENV !== 'test') {
      console.info(`[Kinetix Mailer] SMTP_HOST not set. OTP for ${to} (${purpose}): ${otp}`);
    }
    return;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  // Port 587/25 use STARTTLS (secure: false); implicit TLS (secure: true) is only for port 465.
  const secure = port === 465 || (process.env.SMTP_SECURE === 'true' && port !== 587 && port !== 25);
  const requireTLS = port === 587 && process.env.SMTP_SECURE === 'true';
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM?.trim() || 'Kinetix HR <no-reply@kinetix.local>';

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS,
    auth: user ? { user, pass } : undefined,
  });

  await transporter.sendMail({ from, to, subject, text, html });
}
