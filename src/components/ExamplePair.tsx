import type { ExamplePair as Pair } from '@/content/examples';
import { EXAMPLE_NOTE } from '@/content/examples';
import { ProjectImage } from './ProjectCard';
import styles from './ExamplePair.module.css';

/** A clearly labelled example before/after (not a real Paragon job). */
export function ExamplePair({ pair, name }: { pair: Pair; name: string }) {
  return (
    <figure className={styles.wrap}>
      <div className={styles.grid}>
        {(['before', 'after'] as const).map((k) => (
          <div key={k} className={styles.cell}>
            <span className={styles.tag}>{k === 'before' ? 'Before' : 'After'} · Example</span>
            <ProjectImage src={pair[k].src} srcSm={pair[k].srcSm} sizes="(max-width: 700px) 50vw, 400px" alt={`Example ${k} photo for ${name}: ${pair[k].caption}`} ratio="3 / 4" />
            <span className={styles.cap}>{pair[k].caption}</span>
          </div>
        ))}
      </div>
      <figcaption className={styles.note}>{EXAMPLE_NOTE}</figcaption>
    </figure>
  );
}
