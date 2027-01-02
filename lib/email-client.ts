export type EmailMessage = { from: string; to: string; subject: string; html: string; text?: string };

function parseFrom(from: string) {
  if (!from) return { name: undefined, email: undefined } as any;
  const m = from.match(/^([^<>]+)<\s*([^<>@\s]+@[^<>@\s]+\.[^<>@\s]+)\s*>$/);
  if (m) return { name: m[1].trim(), email: m[2].toLowerCase() };
  const email = String(from).trim();
  return { name: undefined, email } as any;
}

function htmlToText(html: string) {
  if (!html) return '';
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n\s+/g, '\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}

async function sendViaBrevo(msg: EmailMessage, apiKey: string) {
  const url = 'https://api.brevo.com/v3/smtp/email';
  const sender = parseFrom(msg.from || process.env.BREVO_FROM || process.env.RESEND_FROM || 'Clube das Leitoras <onboarding@resend.dev>');

  const body = {
    sender: { name: sender.name, email: sender.email },
    to: [{ email: msg.to }],
    subject: msg.subject,
    htmlContent: msg.html,
    textContent: msg.text ?? htmlToText(msg.html),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    // keep raw text if not JSON
  }

  if (!res.ok) {
    const err: any = new Error('Brevo send error: ' + res.status + ' ' + res.statusText);
    err.status = res.status;
    err.details = parsed;
    console.error('[email-client] Brevo error response:', parsed);
    throw err;
  }

  console.info('[email-client] Brevo success response:', parsed);
  return parsed;
}

async function sendViaResend(msg: EmailMessage, apiKey: string) {
  const url = 'https://api.resend.com/emails';
  const from = (process.env.RESEND_FROM?.trim() || msg.from || process.env.BREVO_FROM?.trim() || 'Clube das Leitoras <onboarding@resend.dev>');

  const body = {
    from,
    to: [msg.to],
    subject: msg.subject,
    html: msg.html,
    text: msg.text ?? htmlToText(msg.html),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    // keep raw text if not JSON
  }

  if (!res.ok) {
    const err: any = new Error('Resend send error: ' + res.status + ' ' + res.statusText);
    err.status = res.status;
    err.details = parsed;
    console.error('[email-client] Resend error response:', parsed);
    throw err;
  }

  console.info('[email-client] Resend success response:', parsed);
  return parsed;
}

export async function sendEmail(msg: EmailMessage) {
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const preferred = process.env.EMAIL_PROVIDER?.trim().toLowerCase();

  const providers: Array<{ name: 'brevo' | 'resend'; send: () => Promise<any> }> = [];
  if (preferred === 'resend') {
    if (resendKey) providers.push({ name: 'resend', send: () => sendViaResend(msg, resendKey) });
  } else if (preferred === 'brevo') {
    if (brevoKey) providers.push({ name: 'brevo', send: () => sendViaBrevo(msg, brevoKey) });
  } else {
    if (brevoKey) providers.push({ name: 'brevo', send: () => sendViaBrevo(msg, brevoKey) });
    if (resendKey) providers.push({ name: 'resend', send: () => sendViaResend(msg, resendKey) });
  }

  if (providers.length === 0) {
    if (preferred === 'resend') throw new Error('RESEND_API_KEY não configurada');
    if (preferred === 'brevo') throw new Error('BREVO_API_KEY não configurada');
    throw new Error('BREVO_API_KEY ou RESEND_API_KEY não configurada');
  }

  let lastError: unknown;
  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    try {
      return await provider.send();
    } catch (err) {
      lastError = err;
      if (i < providers.length - 1) {
        console.warn(`[email-client] Falha ao enviar via ${provider.name}, tentando fallback para ${providers[i + 1].name}...`);
      }
    }
  }

  throw lastError;
}

export async function sendBatch(messages: EmailMessage[]) {
  // Simple sequential sender to avoid rate-limits; can be optimized later
  for (const m of messages) {
    try {
      await sendEmail(m);
    } catch (e) {
      console.error('[email-client] erro ao enviar email para', m.to, e);
    }
  }
}

export function getFromAddressFallback() {
  return process.env.BREVO_FROM ?? process.env.RESEND_FROM ?? 'Clube das Leitoras <onboarding@resend.dev>';
}
