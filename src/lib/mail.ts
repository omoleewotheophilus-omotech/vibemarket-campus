import { promises as fs } from "fs";
import path from "path";

/**
 * Transactional email (verification codes, password reset).
 *
 * Dormant until SMTP is configured: when SMTP_HOST / SMTP_USER / SMTP_PASS
 * are absent, nothing is sent and email-verification enforcement stays off.
 * The moment those env vars exist (e.g. in the Vercel dashboard), sending
 * and gating turn on automatically — no code change needed.
 *
 * Local/test: when not production, outgoing mail is appended as JSON lines
 * to MAIL_OUTBOX_FILE (default /tmp/vibemarket-mail-outbox.jsonl) so tests
 * can read verification codes. Codes are never exposed via API responses.
 */
export const smtpConfigured = () =>
  !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

/**
 * Kill-switch: verification enforcement/sending is active only when SMTP is
 * configured AND EMAIL_VERIFICATION_ENABLED is not "false". Setting it to
 * "false" (e.g. while SMTP credentials are broken) restores dormant
 * behaviour — no gating, no code emails attempted — without removing the
 * SMTP settings. Defaults to enabled when SMTP is present.
 */
export const emailVerificationEnabled = () =>
  smtpConfigured() &&
  (process.env.EMAIL_VERIFICATION_ENABLED || "").trim().toLowerCase() !== "false";

const outboxFile = () =>
  process.env.MAIL_OUTBOX_FILE || "/tmp/vibemarket-mail-outbox.jsonl";

export interface MailResult { sent: boolean; configured: boolean; via?: "smtp" | "outbox" }

export async function sendMail(opts: {
  to: string; subject: string; text: string; html?: string;
}): Promise<MailResult> {
  const configured = smtpConfigured();
  const isProd = process.env.NODE_ENV === "production";

  // Test/dev stub: capture to outbox instead of a real SMTP server. An
  // explicit MAIL_OUTBOX_FILE opts in even under `next start` (local E2E);
  // it is never set in real production. Without it, only non-production
  // runs with no SMTP fall back to the default outbox path.
  if (process.env.MAIL_OUTBOX_FILE || (!isProd && !configured)) {
    const file = outboxFile();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.appendFile(file, JSON.stringify({ ...opts, at: new Date().toISOString() }) + "\n", "utf8");
    return { sent: true, configured, via: "outbox" };
  }
  if (!configured) return { sent: false, configured: false };

  const nodemailer = (await import("nodemailer")).default;
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    // Google shows app passwords in space-separated groups; strip spaces
    // so a pasted-as-shown password still authenticates.
    auth: { user: process.env.SMTP_USER, pass: (process.env.SMTP_PASS || "").replace(/\s+/g, "") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
  } catch (e) {
    // Log only the error category (never credentials or message content)
    // so SMTP misconfiguration is diagnosable from runtime logs.
    const err = e as { code?: string; responseCode?: number; command?: string };
    console.error("[mail] SMTP send failed", {
      code: err.code || "unknown",
      responseCode: err.responseCode || null,
      command: err.command || null,
    });
    throw e;
  }
  return { sent: true, configured: true, via: "smtp" };
}

export function verificationEmail(code: string, name?: string) {
  const greeting = name ? `Hi ${name.split(" ")[0]},` : "Hi,";
  return {
    subject: "Your VibeMarket verification code",
    text: [
      greeting,
      "",
      "Welcome to VibeMarket — your campus marketplace across Lagos.",
      "",
      `Your verification code is: ${code}`,
      "",
      "Enter this code on VibeMarket to verify your email address. It expires in 15 minutes.",
      "",
      "If you did not create a VibeMarket account, you can ignore this email.",
      "",
      "— The VibeMarket team",
    ].join("\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#222325">
  <p style="font-size:22px;font-weight:bold;margin:0 0 20px">Vibe<span style="color:#6d28d9">Market</span><span style="color:#6d28d9">.</span></p>
  <p style="font-size:15px;line-height:1.55">${greeting}</p>
  <p style="font-size:15px;line-height:1.55">Welcome to VibeMarket — your campus marketplace across Lagos. Enter this code to verify your email address:</p>
  <p style="font-size:36px;font-weight:bold;letter-spacing:8px;text-align:center;background:#f5f3ff;border:1px solid #e4e5e7;border-radius:8px;padding:18px 0;margin:20px 0;color:#222325">${code}</p>
  <p style="font-size:14px;line-height:1.55;color:#62646a">This code expires in 15 minutes. If you did not create a VibeMarket account, you can ignore this email.</p>
  <p style="font-size:14px;line-height:1.55;color:#62646a">— The VibeMarket team</p>
</div>`,
  };
}

export function sellerDigestEmail(name: string, title: string, message: string) {
  const first = name.split(" ")[0] || "there";
  return {
    subject: title,
    text: [
      `Hi ${first},`, "", message, "",
      "Open your Seller Dashboard: https://vibemarket.com.ng/sell", "",
      "You receive this weekly summary because you sell on VibeMarket. You can turn it off in your profile notification settings.",
      "", "— The VibeMarket team",
    ].join("\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#222325">
  <p style="font-size:22px;font-weight:bold;margin:0 0 20px">Vibe<span style="color:#6d28d9">Market</span><span style="color:#6d28d9">.</span></p>
  <p style="font-size:15px;line-height:1.55">Hi ${first},</p>
  <p style="font-size:15px;line-height:1.55">${message}</p>
  <p style="margin:20px 0"><a href="https://vibemarket.com.ng/sell" style="display:inline-block;background:#6d28d9;color:#ffffff;font-weight:bold;font-size:15px;text-decoration:none;border-radius:6px;padding:12px 22px">Open Seller Dashboard</a></p>
  <p style="font-size:13px;line-height:1.55;color:#62646a">You receive this weekly summary because you sell on VibeMarket. You can turn it off in your profile notification settings.</p>
  <p style="font-size:14px;line-height:1.55;color:#62646a">— The VibeMarket team</p>
</div>`,
  };
}

export function passwordResetEmail(link: string) {
  return {
    subject: "Reset your VibeMarket password",
    text: [
      "Hi,",
      "",
      "We received a request to reset your VibeMarket password.",
      "",
      `Reset your password within 1 hour: ${link}`,
      "",
      "If you did not request this, you can ignore this email — your password will not change.",
      "",
      "— The VibeMarket team",
    ].join("\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#222325">
  <p style="font-size:22px;font-weight:bold;margin:0 0 20px">Vibe<span style="color:#6d28d9">Market</span><span style="color:#6d28d9">.</span></p>
  <p style="font-size:15px;line-height:1.55">We received a request to reset your VibeMarket password.</p>
  <p style="margin:20px 0"><a href="${link}" style="display:inline-block;background:#6d28d9;color:#ffffff;font-weight:bold;font-size:15px;text-decoration:none;border-radius:6px;padding:12px 22px">Reset your password</a></p>
  <p style="font-size:14px;line-height:1.55;color:#62646a">This link expires in 1 hour. If you did not request this, you can ignore this email — your password will not change.</p>
  <p style="font-size:14px;line-height:1.55;color:#62646a">— The VibeMarket team</p>
</div>`,
  };
}
