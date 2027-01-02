import assert from 'node:assert/strict';
import test from 'node:test';
import { sendEmail } from './email-client';

test('faz fallback automático para Resend quando Brevo falha por limite', async () => {
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevResend = process.env.RESEND_API_KEY;
  const prevProvider = process.env.EMAIL_PROVIDER;
  const prevFetch = globalThis.fetch;

  process.env.BREVO_API_KEY = 'brevo-test-key';
  process.env.RESEND_API_KEY = 'resend-test-key';
  process.env.EMAIL_PROVIDER = 'auto';

  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    const target = String(url);
    calls.push(target);
    if (target.includes('brevo.com')) {
      return new Response(JSON.stringify({ message: 'Too many requests' }), { status: 429, statusText: 'Too Many Requests' });
    }
    return new Response(JSON.stringify({ id: 'resend-msg-123' }), { status: 200 });
  }) as typeof fetch;

  try {
    const res = await sendEmail({
      from: 'Clube das Leitoras <no-reply@clubedasleitoras.com.br>',
      to: 'leitora@example.com',
      subject: 'Senha temporária',
      html: '<p>Sua senha</p>',
    });

    assert.deepEqual(res, { id: 'resend-msg-123' });
    assert.deepEqual(calls, [
      'https://api.brevo.com/v3/smtp/email',
      'https://api.resend.com/emails',
    ]);
  } finally {
    globalThis.fetch = prevFetch;
    process.env.BREVO_API_KEY = prevBrevo;
    process.env.RESEND_API_KEY = prevResend;
    process.env.EMAIL_PROVIDER = prevProvider;
  }
});

test('usa Resend primeiro quando EMAIL_PROVIDER=resend', async () => {
  const prevBrevo = process.env.BREVO_API_KEY;
  const prevResend = process.env.RESEND_API_KEY;
  const prevProvider = process.env.EMAIL_PROVIDER;
  const prevFetch = globalThis.fetch;

  process.env.BREVO_API_KEY = 'brevo-test-key';
  process.env.RESEND_API_KEY = 'resend-test-key';
  process.env.EMAIL_PROVIDER = 'resend';

  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ id: 'resend-primary-1' }), { status: 200 });
  }) as typeof fetch;

  try {
    const res = await sendEmail({
      from: 'Clube das Leitoras <no-reply@clubedasleitoras.com.br>',
      to: 'leitora@example.com',
      subject: 'Senha temporária',
      html: '<p>Sua senha</p>',
    });

    assert.deepEqual(res, { id: 'resend-primary-1' });
    assert.deepEqual(calls, ['https://api.resend.com/emails']);
  } finally {
    globalThis.fetch = prevFetch;
    process.env.BREVO_API_KEY = prevBrevo;
    process.env.RESEND_API_KEY = prevResend;
    process.env.EMAIL_PROVIDER = prevProvider;
  }
});
