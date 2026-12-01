import nodemailer from 'nodemailer';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}
export type SendMail = (mail: Mail) => Promise<void>;

/** Envío por SMTP; null si no hay servidor de correo configurado. */
export function smtpMailer(e: { SMTP_HOST?: string; SMTP_PORT: number; SMTP_USER?: string; SMTP_PASS?: string; MAIL_FROM?: string }): SendMail | null {
  if (!e.SMTP_HOST || !e.SMTP_USER || !e.SMTP_PASS) return null;
  const transport = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
  });
  const from = e.MAIL_FROM || `BryBall Importaciones <${e.SMTP_USER}>`;
  return async (m) => {
    await transport.sendMail({ from, ...m });
  };
}
