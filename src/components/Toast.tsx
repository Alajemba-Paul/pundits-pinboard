import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { playNotify } from '../utils/ruidoSfx';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  const lastMessageRef = useRef<string | null>(null);

  useEffect(() => {
    if (!message) {
      lastMessageRef.current = null;
      return;
    }
    if (lastMessageRef.current === message) return;
    lastMessageRef.current = message;
    playNotify(0.08);
  }, [message]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="crt-terminal fixed bottom-16 left-1/2 z-[75] flex -translate-x-1/2 items-center gap-2 px-3.5 py-2 font-mono text-[11px] text-[#4ADE80]"
    >
      <Check className="h-3.5 w-3.5 text-[#4ADE80]" strokeWidth={2} />
      <span>{message}</span>
    </div>
  );
}
