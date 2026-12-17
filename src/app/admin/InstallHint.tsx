'use client';

import { useEffect, useState } from 'react';
import styles from './admin.module.css';

type PromptEvent = Event & { prompt: () => Promise<void> };

/** A one-time tip on phones: put the dashboard on the home screen. Hidden once installed or dismissed. */
export function InstallHint() {
  const [show, setShow] = useState<'' | 'android' | 'ios'>('');
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = localStorage.getItem('paragon.installHint') === 'no'; } catch { /* private mode */ }
    // Not over the field tools, where it would cover what's being typed or said.
    const busyPage = /^\/admin\/(walkthrough|rate|tablet)/.test(window.location.pathname);
    if (standalone || dismissed || busyPage || !window.matchMedia('(max-width: 860px)').matches) return;
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as PromptEvent); setShow('android'); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setShow('ios');
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  if (!show) return null;
  const close = () => { setShow(''); try { localStorage.setItem('paragon.installHint', 'no'); } catch { /* ignore */ } };
  return (
    <div className={styles.installHint} role="status">
      <span>{show === 'ios' ? <>Add this to your home screen: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</> : 'Install Paragon Staff on this phone for one-tap access.'}</span>
      {show === 'android' && evt && <button className="btn btn-primary" onClick={async () => { await evt.prompt(); close(); }}>Install</button>}
      <button className="btn" onClick={close} aria-label="Dismiss">Not now</button>
    </div>
  );
}
