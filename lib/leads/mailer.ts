import nodemailer from "nodemailer";

// Wspólny transport SMTP dla formularzy. null = SMTP nieskonfigurowany (dev / preview bez sekretów).
export function smtpTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

export const smtpFrom = (label: string) =>
  `"${label}" <${process.env.SMTP_FROM ?? process.env.SMTP_USER}>`;
