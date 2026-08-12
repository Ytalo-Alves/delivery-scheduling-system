import nodemailer from 'nodemailer';

export type MailPayload = {
  to: string;
  subject: string;
  message: string;
};

export interface Mailer {
  send(payload: MailPayload): Promise<void>;
}

export class NoopMailer implements Mailer {
  async send() {
    return undefined;
  }
}

export class NodemailerMailer implements Mailer {
  private readonly transporter;
  private readonly from: string;

  constructor(config: {
    host?: string;
    port?: number;
    user?: string;
    pass?: string;
    from?: string;
  }) {
    this.from = config.from ?? 'Agendamento de Entregas <noreply@example.com>';
    this.transporter = config.host
      ? nodemailer.createTransport({
          host: config.host,
          port: config.port ?? 587,
          secure: (config.port ?? 587) === 465,
          auth: config.user && config.pass ? { user: config.user, pass: config.pass } : undefined
        })
      : null;
  }

  async send(payload: MailPayload) {
    if (!this.transporter) return;

    await this.transporter.sendMail({
      from: this.from,
      to: payload.to,
      subject: payload.subject,
      text: payload.message
    });
  }
}
