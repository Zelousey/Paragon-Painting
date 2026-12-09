// A wide brush swipe, drawn from the same idea as the logo's brush stroke: a loaded start, ragged
// edges and a dry-brush tail that breaks into bristle streaks. Shapes come from a fixed seed so the
// server and the browser draw the same thing.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function BrushStroke({ seed = 7, className }: { seed?: number; className?: string }) {
  const r = rng(seed);
  const W = 1000, H = 80, end = 780, steps = 34;
  const top: string[] = [], bottom: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * end;
    const lead = Math.min(1, i / 3); // rounded, loaded start
    top.push(`${x.toFixed(1)},${(8 + (1 - lead) * 16 + r() * 9).toFixed(1)}`);
    bottom.push(`${x.toFixed(1)},${(70 - (1 - lead) * 16 - r() * 9).toFixed(1)}`);
  }
  const body = `M${top.join(' L')} L${bottom.reverse().join(' L')} Z`;
  // Dry-brush tail: separate streaks that thin out and stop at different lengths.
  const tail = Array.from({ length: 9 }, (_, i) => {
    const y = 12 + i * 6.6 + r() * 3;
    const h = 2.5 + r() * 5;
    const x2 = end + 60 + r() * (W - end - 70);
    return <path key={i} d={`M${end - 40},${y} L${x2},${y + (r() - 0.5) * 4} L${x2 - 6},${y + h} L${end - 40},${y + h + 1} Z`} fill="currentColor" opacity={0.55 + r() * 0.45} />;
  });
  const streaks = Array.from({ length: 6 }, (_, i) => {
    const y = 18 + i * 8 + r() * 3;
    return <line key={i} x1={20 + r() * 80} x2={end - 60 - r() * 200} y1={y} y2={y + (r() - 0.5) * 3} stroke="#fff" strokeOpacity={0.07 + r() * 0.08} strokeWidth={1 + r() * 2} strokeLinecap="round" />;
  });
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={body} fill="currentColor" />
      {tail}
      {streaks}
    </svg>
  );
}
