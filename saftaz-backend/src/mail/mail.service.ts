import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OtpPurpose } from '@prisma/client';
import { createTransport, type Transporter } from 'nodemailer';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const PURPOSE_TEXT: Record<OtpPurpose, { subject: string; lead: string }> = {
  SIGNUP: { subject: 'SAFTAZ бүртгэл баталгаажуулах код', lead: 'SAFTAZ-д бүртгүүлж байгаа таны баталгаажуулах код:' },
  LOGIN_DEVICE: {
    subject: 'SAFTAZ шинэ төхөөрөмжөөс нэвтрэх код',
    lead: 'Таны SAFTAZ бүртгэлд шинэ төхөөрөмжөөс нэвтрэх оролдлого хийгдлээ. Хэрэв энэ нь та бол доорх кодыг оруулна уу:',
  },
  PASSWORD_RESET: { subject: 'SAFTAZ нууц үг сэргээх код', lead: 'Таны SAFTAZ нууц үгийг сэргээх код:' },
};

/**
 * Sends e-mail over SMTP (SMTP_HOST …). Without SMTP outside production the message is written to
 * the log instead, so local development works with no mail server.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService) {}

  private get smtpConfigured(): boolean {
    return !!this.config.get<string>('SMTP_HOST');
  }

  private get production(): boolean {
    return this.config.get('NODE_ENV') === 'production';
  }

  /** Can we deliver e-mail (SMTP configured, or the dev log fallback)? */
  get enabled(): boolean {
    return this.smtpConfigured || !this.production;
  }

  async sendOtp(to: string, code: string, purpose: OtpPurpose, minutes: number): Promise<void> {
    const t = PURPOSE_TEXT[purpose];
    const foot = `Код ${minutes} минутын дотор хүчинтэй. Хэрэв та энэ үйлдлийг хийгээгүй бол энэ имэйлийг үл тоомсорлож, нууц үгээ солино уу.`;
    await this.send({
      to,
      subject: `${t.subject}: ${code}`,
      text: `${t.lead}\n\n${code}\n\n${foot}\n\nSAFTAZ.MN`,
      html: `<!doctype html><html lang="mn"><body style="margin:0;background:#0B0B12;font-family:Arial,Helvetica,sans-serif;color:#FFFFFF">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B0B12;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#171722;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;letter-spacing:2px">SAFTAZ</td></tr>
<tr><td style="padding-top:20px;font-size:15px;line-height:1.5;color:#E4E4E7">${t.lead}</td></tr>
<tr><td style="padding:24px 0"><div style="font-size:34px;font-weight:bold;letter-spacing:10px;color:#38D9A9;font-family:'Courier New',monospace">${code}</div></td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#A1A1AA">${foot}</td></tr>
</table></td></tr></table></body></html>`,
    });
  }

  async send(mail: OutgoingMail): Promise<void> {
    if (!this.smtpConfigured) {
      if (this.production) throw new Error('SMTP is not configured');
      this.logger.warn(`[dev mail, SMTP not configured] to=${mail.to} subject="${mail.subject}"`);
      return;
    }
    this.transporter ??= createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port: Number(this.config.get('SMTP_PORT') ?? 587),
      secure: this.config.get('SMTP_SECURE') === 'true',
      auth: this.config.get<string>('SMTP_USER')
        ? { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASS') }
        : undefined,
    });
    await this.transporter.sendMail({
      from: this.config.get<string>('MAIL_FROM') || 'SAFTAZ <no-reply@saftaz.mn>',
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
  }
}
