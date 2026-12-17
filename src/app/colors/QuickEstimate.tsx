'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { firebase } from '@/lib/firebase';
import { CountUp } from '@/components/CountUp';
import { WaitTime } from '@/components/WaitTime';
import { DEFAULT_PRICING, estimatePrice, mergePricing, type PricingConfig } from '../../../shared/pricing';
import { branches, type ProjectType } from '../../../shared/estimateQuestions';
import type { Scene } from './scene';
import styles from './colors.module.css';

// A first price straight from the colour tool: the painted areas' names (siding, trim, shutters…)
// plus one or two quick questions, priced with the same rates as the full estimate. It's a starting
// point only; "Get a More Accurate Estimate" opens the full form already filled in.

type Answers = Record<string, string | string[]>;
const STOREYS = branches.exterior.find((q) => q.id === 'ext_stories')!;
const SIZES = branches.exterior.find((q) => q.id === 'ext_size')!;
const ROOM_SIZES = branches.interior.find((q) => q.id === 'int_size')!;
const opts = (q: { kind: string; options?: string[] }) => ('options' in q ? q.options ?? [] : []);

let pricing: Promise<PricingConfig> | null = null;
function loadPricing() {
  pricing ??= (async () => {
    try {
      const snap = await getDoc(doc(firebase().db, 'settings/pricing'));
      return mergePricing(snap.get('config'));
    } catch {
      return DEFAULT_PRICING;
    }
  })();
  return pricing;
}

/** Turns the colour tool's areas into estimate answers. */
export function toEstimate(scene: Scene, cats: string[], extra: { storeys: string; size: string; rooms: string; roomSize: string }) {
  const types = new Set<ProjectType>();
  const answers: Answers = {};
  const has = (...c: string[]) => c.some((x) => cats.includes(x));
  const indoor = scene === 'room' || (scene === 'unknown' && has('Walls', 'Ceiling', 'Cabinets') && !has('Siding', 'Deck floor', 'Railings', 'Posts', 'Shutters'));
  if (indoor) {
    const surfaces = [has('Walls', 'Other') && 'Walls', has('Ceiling') && 'Ceilings', has('Trim', 'Windows') && 'Trim', has('Doors') && 'Doors'].filter(Boolean) as string[];
    if (surfaces.length) {
      types.add('interior');
      Object.assign(answers, { int_rooms: extra.rooms, int_size: extra.roomSize, int_surfaces: surfaces, int_height: 'About 8 ft', int_condition: ['Good – ready for paint'], int_color: 'Not decided yet', int_furniture: 'Some furniture, we can move it' });
    }
    if (has('Cabinets')) { types.add('cabinets'); Object.assign(answers, { cab_size: 'Medium (20–35)', cab_finish: 'Not sure' }); }
  } else {
    const include = [
      has('Siding', 'Walls', 'Other') && scene !== 'deck' && 'Siding',
      has('Trim', 'Windows') && scene !== 'deck' && 'Trim',
      has('Doors') && 'Doors',
      has('Shutters') && 'Shutters',
      has('Garage door') && 'Garage door',
      (scene === 'deck' || has('Deck floor', 'Railings', 'Posts', 'Deck')) && 'Deck or porch',
    ].filter(Boolean) as string[];
    if (include.length) {
      types.add('exterior');
      Object.assign(answers, { ext_include: include, ext_access: 'Not sure', ext_siding: 'Not sure' });
      if (include.includes('Siding') || include.includes('Trim')) Object.assign(answers, { ext_stories: extra.storeys, ext_size: extra.size });
    }
  }
  return { types: [...types], answers };
}

export function QuickEstimate({ scene, categories, colors }: { scene: Scene; categories: string[]; colors: string[] }) {
  const [storeys, setStoreys] = useState('2');
  const [size, setSize] = useState(opts(SIZES)[1]);
  const [rooms, setRooms] = useState('1');
  const [roomSize, setRoomSize] = useState(opts(ROOM_SIZES)[1]);
  const [cfg, setCfg] = useState<PricingConfig | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => { loadPricing().then(setCfg); }, []);

  const { types, answers } = useMemo(() => toEstimate(scene, categories, { storeys, size, rooms, roomSize }), [scene, categories, storeys, size, rooms, roomSize]);
  const est = useMemo(() => (cfg && types.length ? estimatePrice(types, answers, false, cfg) : null), [cfg, types, answers]);
  const exteriorBody = types.includes('exterior') && Array.isArray(answers.ext_include) && (answers.ext_include.includes('Siding') || answers.ext_include.includes('Trim'));

  const href = `/estimate?${new URLSearchParams({
    ...(types.length ? { type: types.join(',') } : {}),
    ...(colors.length ? { color: [...new Set(colors)].join('; ') } : {}),
    ...(types.length ? { q: JSON.stringify(answers) } : {}),
    src: 'color-tool',
  }).toString()}`;

  if (!types.length) {
    return (
      <div className={styles.quick}>
        <p className={styles.quickH}>Want a price?</p>
        <p className="muted">Tell us what each area is (siding, trim, walls…) with the buttons above and we’ll show a starting price.</p>
      </div>
    );
  }

  return (
    <section className={styles.quick} aria-labelledby="quick-h">
      <p id="quick-h" className={styles.quickH}>Quick estimate</p>
      <p className="muted">For: {[...new Set(categories)].join(', ').toLowerCase()}.</p>
      {exteriorBody && (
        <div className={styles.quickQs}>
          <label>Storeys
            <select value={storeys} onChange={(e) => setStoreys(e.target.value)}>{opts(STOREYS).map((o) => <option key={o}>{o}</option>)}</select>
          </label>
          <label>House size
            <select value={size} onChange={(e) => setSize(e.target.value)}>{opts(SIZES).filter((o) => o !== 'Not sure').map((o) => <option key={o}>{o}</option>)}</select>
          </label>
        </div>
      )}
      {types.includes('interior') && (
        <div className={styles.quickQs}>
          <label>Rooms like this
            <select value={rooms} onChange={(e) => setRooms(e.target.value)}>{['1', '2', '3', '4', '5', '6', '8', '10'].map((o) => <option key={o}>{o}</option>)}</select>
          </label>
          <label>Room size
            <select value={roomSize} onChange={(e) => setRoomSize(e.target.value)}>{opts(ROOM_SIZES).filter((o) => o !== 'A mix').map((o) => <option key={o}>{o}</option>)}</select>
          </label>
        </div>
      )}
      {!shown ? (
        <div className={styles.quickGate}>
          <p>This is a starting estimate from your photo and a few answers. It is <strong>not a quote or a final price</strong>: your real price comes after we review the project, and it may be higher or lower.</p>
          <button className="btn btn-primary" onClick={() => setShown(true)} disabled={!est}>I understand, show my starting price</button>
        </div>
      ) : est && est.priced ? (
        <div className={styles.quickResult} aria-live="polite">
          <p className={styles.quickLabel}>Initial estimate</p>
          <p className={styles.quickRange} aria-label={`About ${est.low} to ${est.high} dollars`}>
            <CountUp value={est.low} ms={1100} /> <span>–</span> <CountUp value={est.high} ms={1100} />
          </p>
          <p className="muted" style={{ fontSize: '0.88rem' }}>Not a final price. Prep work, repairs, access and the exact size can change it.</p>
          <WaitTime compact />
          <Link className="btn btn-primary" href={href}>Get a More Accurate Estimate</Link>
        </div>
      ) : (
        <div className={styles.quickResult}>
          <p>{est?.needsVisit.join(' ') || 'We’ll need a few more details to price this.'}</p>
          <Link className="btn btn-primary" href={href}>Get a More Accurate Estimate</Link>
        </div>
      )}
    </section>
  );
}
