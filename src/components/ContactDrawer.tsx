import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Loader2 } from 'lucide-react';
import type { Handle } from '@anaarsonist/ruido';
import { sound } from '@anaarsonist/ruido/react';
import { IDENTITY, SOCIAL_LINKS } from '../data/museumData';
import { playError, playSuccess, startLoading } from '../utils/ruidoSfx';
import { SocialMedallion } from './SocialMedallions';

interface ContactDrawerProps {
  open: boolean;
  onClose: () => void;
  onToast?: (message: string) => void;
}

const MAX_NAME_LEN = 80;
const MAX_EMAIL_LEN = 120;
const MAX_MESSAGE_LEN = 2000;
const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export function ContactDrawer({ open, onClose, onToast }: ContactDrawerProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const loadingHandleRef = useRef<Handle | null>(null);

  const releaseLoading = () => {
    loadingHandleRef.current?.release();
    loadingHandleRef.current = null;
  };

  useEffect(() => {
    if (!open) {
      setCopiedEmail(false);
      setErrorMsg(null);
      setSent(false);
      releaseLoading();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      releaseLoading();
    };
  }, [open, onClose]);

  const handleCopyEmail = async (emailAddr: string) => {
    try {
      await navigator.clipboard.writeText(emailAddr);
      setCopiedEmail(true);
      playSuccess('subtle');
      onToast?.('Email copied to clipboard.');
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      playError('subtle');
      onToast?.('Could not copy email.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.trim().slice(0, MAX_NAME_LEN);
    const cleanEmail = email.trim().slice(0, MAX_EMAIL_LEN);
    const cleanMessage = message.trim().slice(0, MAX_MESSAGE_LEN);

    if (!cleanName) {
      playError('subtle');
      const msg = 'Enter your name.';
      setErrorMsg(msg);
      onToast?.(msg);
      return;
    }

    if (!cleanEmail || cleanEmail.includes('..') || !EMAIL_PATTERN.test(cleanEmail)) {
      playError('subtle');
      const msg = 'Enter a valid email address.';
      setErrorMsg(msg);
      onToast?.(msg);
      return;
    }

    if (!cleanMessage) {
      playError('subtle');
      const msg = 'Enter a message.';
      setErrorMsg(msg);
      onToast?.(msg);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSent(false);
    releaseLoading();
    loadingHandleRef.current = startLoading();

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          message: cleanMessage,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        const msg = payload.error ?? 'Could not send message. Please try again.';
        playError('subtle');
        setErrorMsg(msg);
        onToast?.(msg);
        return;
      }

      setName('');
      setEmail('');
      setMessage('');
      setSent(true);
      playSuccess('strong');
      onToast?.('Message dispatched.');
    } catch {
      const msg = 'Network error. Could not send message.';
      playError('subtle');
      setErrorMsg(msg);
      onToast?.(msg);
    } finally {
      releaseLoading();
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-3 md:items-center md:justify-end md:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Contact"
    >
      <button
        type="button"
        aria-label="Close contact"
        onClick={onClose}
        className="absolute inset-0 bg-black/82"
      />

      <aside className="crt-terminal relative z-10 flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden md:w-[390px]">
        <div className="flex items-center justify-between border-b border-[rgba(74,222,128,0.26)] bg-[#070C07] px-3.5 py-2.5 font-mono">
          <div>
            <p className="text-[10px] text-[#22C55E]/80">// DIRECT CHANNELS</p>
            <h2 className="text-sm font-semibold text-[#4ADE80]">Contact</h2>
            <p className="text-[10px] text-[#22C55E]/70">{IDENTITY.location}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ctrl-press rounded-[2px] border border-[rgba(74,222,128,0.3)] px-2 py-0.5 text-[10px] text-[#4ADE80]"
          >
            [ CLOSE // ESC ]
          </button>
        </div>

        <div className="sheet-scroll space-y-4 p-4 font-mono">
          <ul className="space-y-1.5">
            {SOCIAL_LINKS.map((social) => {
              const isEmail = social.kind === 'email';
              return (
                <li key={social.id} className="flex items-stretch gap-1.5">
                  <a
                    href={social.url}
                    target={isEmail ? undefined : '_blank'}
                    rel={isEmail ? undefined : 'noreferrer'}
                    {...sound({ cue: 'tap', emphasis: 'subtle', volume: 0.65 })}
                    className="ctrl-press flex min-w-0 flex-1 items-center justify-between rounded-[2px] border border-[rgba(74,222,128,0.18)] px-3 py-2 hover:bg-[rgba(74,222,128,0.08)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <SocialMedallion kind={social.kind} />
                      <span className="min-w-0">
                        <span className="block text-xs text-[#4ADE80]">
                          {social.label}
                        </span>
                        <span className="block truncate text-[10px] text-[#22C55E]/75">
                          {social.handle}
                        </span>
                      </span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" strokeWidth={1.6} />
                  </a>
                  {isEmail && (
                    <button
                      type="button"
                      onClick={() => void handleCopyEmail(social.handle)}
                      aria-label="Copy email address"
                      title="Copy email"
                      className="ctrl-press inline-flex shrink-0 items-center justify-center rounded-[2px] border border-[rgba(74,222,128,0.18)] px-2.5 text-[#4ADE80] hover:bg-[rgba(74,222,128,0.08)]"
                    >
                      {copiedEmail ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-2 border-t border-[rgba(74,222,128,0.22)] pt-3.5"
          >
            <p className="text-[10px] tracking-[0.06em] text-[#22C55E]/80">
              // DISPATCH MESSAGE
            </p>

            <input
              type="text"
              value={name}
              maxLength={MAX_NAME_LEN}
              autoComplete="name"
              disabled={submitting}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg(null);
                if (sent) setSent(false);
              }}
              placeholder="Name"
              aria-label="Your name"
              {...sound({ cue: 'type', on: 'key', emphasis: 'subtle', volume: 0.5 })}
              className="w-full rounded-[2px] border border-[rgba(74,222,128,0.25)] bg-[#030503] px-2.5 py-1.5 text-[16px] text-[#86EFAC] placeholder:text-[#22C55E]/45 focus:border-[#4ADE80]/70 focus:outline-none disabled:opacity-50 sm:text-[11px]"
            />

            <input
              type="email"
              value={email}
              maxLength={MAX_EMAIL_LEN}
              autoComplete="email"
              disabled={submitting}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMsg) setErrorMsg(null);
                if (sent) setSent(false);
              }}
              placeholder="Email"
              aria-label="Your email"
              {...sound({ cue: 'type', on: 'key', emphasis: 'subtle', volume: 0.5 })}
              className="w-full rounded-[2px] border border-[rgba(74,222,128,0.25)] bg-[#030503] px-2.5 py-1.5 text-[16px] text-[#86EFAC] placeholder:text-[#22C55E]/45 focus:border-[#4ADE80]/70 focus:outline-none disabled:opacity-50 sm:text-[11px]"
            />

            <textarea
              rows={3}
              value={message}
              maxLength={MAX_MESSAGE_LEN}
              disabled={submitting}
              onChange={(e) => {
                setMessage(e.target.value);
                if (errorMsg) setErrorMsg(null);
                if (sent) setSent(false);
              }}
              placeholder="Message"
              aria-label="Your message"
              {...sound({ cue: 'type', on: 'key', emphasis: 'subtle', volume: 0.45 })}
              className="w-full resize-none rounded-[2px] border border-[rgba(74,222,128,0.25)] bg-[#030503] px-2.5 py-1.5 text-[16px] leading-relaxed text-[#86EFAC] placeholder:text-[#22C55E]/45 focus:border-[#4ADE80]/70 focus:outline-none disabled:opacity-50 sm:text-[11px]"
            />

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="min-w-0 flex-1 text-[10px]">
                {errorMsg ? (
                  <p role="alert" className="text-[#F87171]">
                    {errorMsg}
                  </p>
                ) : sent ? (
                  <p role="status" className="text-[#4ADE80]">
                    &gt; Transmission delivered.
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="ctrl-press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[2px] border border-[rgba(74,222,128,0.55)] bg-[rgba(74,222,128,0.12)] px-3 py-1.5 text-[10.5px] font-semibold text-[#4ADE80] hover:bg-[rgba(74,222,128,0.2)] disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.75} />
                    <span>[ SENDING… ]</span>
                  </>
                ) : (
                  <span>[ SEND ]</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </aside>
    </div>
  );
}
