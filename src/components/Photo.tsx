import type { CSSProperties } from 'react';

// Placeholder for real project photography. Replaced by next/image + Cloud Storage renditions.
export function Photo({ tone, label, ratio = '4 / 3', className }: { tone: string; label: string; ratio?: string; className?: string }) {
  return (
    <div className={`ph ${className ?? ''}`} data-label={label} style={{ '--tone': tone, '--ratio': ratio } as CSSProperties} role="img" aria-label={`Placeholder photo: ${label}`}>
      <div className="ph-stripes" />
    </div>
  );
}
