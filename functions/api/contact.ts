/// Cloudflare API Handler: /api/contact
/// - Sends portfolio contact submissions via Cloudflare Email Sending (`send_email`) binding.
/// - Applies in-worker per-IP rate limiting (4 POSTs / 10 minutes) returning 429 JSON.
/// - Sanitizes name, email, and message (strips control chars / angle brackets) and never leaks internals.

import {
  JSON_HEADERS,
  checkRateLimit,
  hashClientIp,
  sanitizeText,
} from './_security';

export interface EmailAddress {
  email: string;
  name: string;
}

export interface EmailMessageBuilder {
  to: string | string[] | EmailAddress | EmailAddress[];
  from: string | EmailAddress;
  replyTo?: string | EmailAddress;
  subject: string;
  text?: string;
  html?: string;
}

export interface SendEmailBinding {
  send(message: EmailMessageBuilder): Promise<{ messageId?: string }>;
}

interface Env {
  EMAIL?: SendEmailBinding;
}

interface EventContext<E> {
  request: Request;
  env: E;
}

const CONTACT_FROM = 'contact@alajembapaul.cv';
const CONTACT_TO = 'paulthepundit@gmail.com';
const CONTACT_RATE_LIMIT = 4;
const MAX_NAME_LEN = 80;
const MAX_EMAIL_LEN = 120;
const MAX_MESSAGE_LEN = 2000;

const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

function sanitizeEmail(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F\s]/g, '')
    .trim()
    .slice(0, MAX_EMAIL_LEN);
}

function isValidEmail(email: string): boolean {
  if (!email || email.length > MAX_EMAIL_LEN) return false;
  if (email.includes('..')) return false;
  return EMAIL_PATTERN.test(email);
}

function sanitizeMessage(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

export async function onRequestPost(context: EventContext<Env>): Promise<Response> {
  try {
    if (!context.env?.EMAIL) {
      return new Response(
        JSON.stringify({ error: 'Email service binding "EMAIL" is not configured yet.' }),
        { status: 503, headers: JSON_HEADERS },
      );
    }

    const ipHash = await hashClientIp(context.request, 'paul-the-pundit-contact');
    const rate = checkRateLimit('contact', ipHash, CONTACT_RATE_LIMIT);
    if (!rate.allowed) {
      return new Response(
        JSON.stringify({ error: 'Too many messages sent. Please wait a few minutes and try again.' }),
        {
          status: 429,
          headers: {
            ...JSON_HEADERS,
            'Retry-After': String(rate.retryAfterSec),
          },
        },
      );
    }

    let body: { name?: unknown; email?: unknown; message?: unknown };
    try {
      body = (await context.request.json()) as {
        name?: unknown;
        email?: unknown;
        message?: unknown;
      };
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON payload.' }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    const name = sanitizeText(body.name, MAX_NAME_LEN);
    const email = sanitizeEmail(body.email);
    const message = sanitizeMessage(body.message, MAX_MESSAGE_LEN);

    if (!name) {
      return new Response(
        JSON.stringify({ error: `Please enter your name (1–${MAX_NAME_LEN} characters).` }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidEmail(email)) {
      return new Response(
        JSON.stringify({ error: 'Please enter a valid email address.' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!message) {
      return new Response(
        JSON.stringify({ error: `Please enter a message (1–${MAX_MESSAGE_LEN} characters).` }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const subject = `[Portfolio] New message from ${name}`;
    const text = [
      'New message from Paul The Pundit portfolio.',
      '',
      `Name: ${name}`,
      `Email: ${email}`,
      `Sent: ${new Date().toISOString()}`,
      '',
      'Message:',
      message,
    ].join('\n');

    await context.env.EMAIL.send({
      from: CONTACT_FROM,
      to: CONTACT_TO,
      replyTo: email,
      subject,
      text,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        route: '/api/contact',
        message: err instanceof Error ? err.message : 'Email send failed',
      }),
    );
    return new Response(
      JSON.stringify({ error: 'Could not send message right now. Please try again later.' }),
      { status: 500, headers: JSON_HEADERS },
    );
  }
}
