'use client';

// Speech to text with the browser's built-in recognizer: Chrome on Android, Safari on iPad/iPhone,
// Chrome/Edge on computers. Free, no account. It stops by itself after a silence, so while the
// owner wants it on, it is quietly restarted.
import { useCallback, useEffect, useRef, useState } from 'react';

type Rec = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

export type SpeechState = 'unsupported' | 'idle' | 'listening' | 'paused' | 'blocked';

export function speechSupported() {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** onFinal gets each finished phrase. `interim` is the phrase still being heard. */
export function useSpeech(onFinal: (text: string) => void) {
  const [state, setState] = useState<SpeechState>('idle');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  useEffect(() => { if (!speechSupported()) setState('unsupported'); }, []);

  const make = useCallback((): Rec | null => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) return null;
    const r = new C();
    r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? '';
        if (res.isFinal) { if (t.trim()) cb.current(t.trim()); } else live += t;
      }
      setInterim(live.trim());
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        want.current = false; setState('blocked');
        setError('The microphone is blocked. Allow it for this site in the browser settings (the lock or ⓘ next to the address), then tap the microphone again.');
      } else if (e.error === 'network') setError('Speech needs an internet connection. It will keep trying.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setError(`Speech stopped (${e.error}). Tap the microphone to start again.`);
    };
    r.onend = () => {
      setInterim('');
      if (want.current) { // stopped after a silence: carry on
        setTimeout(() => { if (want.current) { try { r.start(); } catch { /* already started */ } } }, 250);
      } else setState((s) => (s === 'blocked' ? s : 'paused'));
    };
    return r;
  }, []);

  const start = useCallback(() => {
    if (!speechSupported()) return setState('unsupported');
    setError('');
    rec.current ??= make();
    want.current = true;
    try { rec.current?.start(); } catch { /* already listening */ }
    setState('listening');
  }, [make]);

  const pause = useCallback(() => {
    want.current = false;
    try { rec.current?.stop(); } catch { /* not started */ }
    setState('paused');
  }, []);

  useEffect(() => () => { want.current = false; try { rec.current?.abort(); } catch { /* gone */ } }, []);
  return { state, interim, error, start, pause };
}
