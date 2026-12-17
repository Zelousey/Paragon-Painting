'use client';

// Speech to text with the browser's built-in recognizer: Chrome on Android, Safari on iPad/iPhone,
// Chrome/Edge on computers. Free, no account.
//
// Built not to lose words: Safari often never marks a phrase "final" and stops after a pause, so the
// last unfinished phrase is kept when it stops; Chrome on Android can repeat the whole phrase in each
// result, so repeats are trimmed. If the browser stops listening by itself and can't restart without a
// tap, the state becomes "interrupted" (nothing said so far is lost).
import { useCallback, useEffect, useRef, useState } from 'react';

type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };
type Rec = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

export type SpeechState = 'unsupported' | 'idle' | 'listening' | 'interrupted' | 'stopped' | 'blocked';

export function speechSupported() {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** Removes a repeated start: Android Chrome can send "kitchen walls" then "kitchen walls white". */
export function newPart(prev: string, next: string): string {
  const p = prev.trim().toLowerCase(), n = next.trim();
  if (p.length >= 12 && n.toLowerCase().startsWith(p)) return n.slice(p.length).trim(); // short phrases can repeat for real
  return n;
}

/** onText gets each piece of speech once, in order. `interim` is what's being heard right now. */
export function useSpeech(onText: (text: string) => void) {
  const [state, setState] = useState<SpeechState>('idle');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const live = useRef(''); // unfinished phrase: kept if the recognizer stops before finishing it
  const lastFinal = useRef('');
  const ended = useRef<(() => void) | null>(null);
  const cb = useRef(onText);
  cb.current = onText;

  useEffect(() => { if (!speechSupported()) setState('unsupported'); }, []);

  const emit = (t: string) => {
    const part = newPart(lastFinal.current, t);
    lastFinal.current = t.trim();
    if (part) cb.current(part);
  };

  const make = useCallback((): Rec | null => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) return null;
    const r = new C();
    r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onstart = () => { if (want.current) setState('listening'); };
    r.onresult = (e) => {
      let now = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? '';
        if (res.isFinal) { if (t.trim()) emit(t); } else now += t;
      }
      live.current = now.trim();
      setInterim(live.current);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        want.current = false; setState('blocked');
        setError('The microphone is blocked. Allow it for this site in the browser settings (the “aA” or lock next to the address), then tap the microphone again.');
      } else if (e.error === 'network') setError('Speech needs an internet connection.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setError(`Speech stopped (${e.error}).`);
    };
    r.onend = () => {
      // Keep the phrase it was still working on.
      if (live.current) { emit(live.current); live.current = ''; }
      lastFinal.current = '';
      setInterim('');
      if (ended.current) { const f = ended.current; ended.current = null; f(); }
      if (!want.current) return;
      // Stopped by itself after a pause: try to carry on. Some phones need a tap for that.
      let restarted = false;
      const prevStart = r.onstart;
      r.onstart = () => { restarted = true; r.onstart = prevStart; prevStart?.(); };
      try { r.start(); } catch { /* not allowed without a tap */ }
      setTimeout(() => { if (want.current && !restarted) setState('interrupted'); }, 1500);
    };
    return r;
  }, []);

  const start = useCallback(() => {
    if (!speechSupported()) return setState('unsupported');
    setError('');
    rec.current ??= make();
    want.current = true;
    lastFinal.current = '';
    try { rec.current?.start(); } catch { /* already listening */ }
    setState('listening');
  }, [make]);

  /** Stops listening; resolves once the last words are in (or after a moment). */
  const stop = useCallback(() => new Promise<void>((resolve) => {
    want.current = false;
    const done = () => { setState('stopped'); resolve(); };
    const t = setTimeout(() => { ended.current = null; if (live.current) { emit(live.current); live.current = ''; setInterim(''); } done(); }, 1500);
    ended.current = () => { clearTimeout(t); done(); };
    try { rec.current?.stop(); } catch { clearTimeout(t); ended.current = null; done(); }
  }), []);

  useEffect(() => () => { want.current = false; try { rec.current?.abort(); } catch { /* gone */ } }, []);
  return { state, interim, error, start, stop };
}
