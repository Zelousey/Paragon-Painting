'use client';

import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type * as Leaflet from 'leaflet';
import { towns } from '@/content/towns';
import type { ProjectType } from '@/content/services';
import { coverPhoto, type PublicProject } from '../../shared/projects';
import styles from './ServiceAreaMap.module.css';

// Real, interactive map (Leaflet + OpenStreetMap's standard tiles; no API key or account).
// CARTO's free tiles started requiring an API key (Dec 2026), so they were replaced. OSM's tile
// policy allows light use like this with attribution; a busier site should move to a paid provider.
// Markers sit at town centres, never at a customer's home.
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const AREA_KM = 32; // roughly 40 minutes' drive from Holland

const filters: { id: 'all' | ProjectType; label: string }[] = [
  { id: 'all', label: 'All work' },
  { id: 'interior', label: 'Interior' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'cabinets', label: 'Cabinets' },
  { id: 'commercial', label: 'Commercial' },
];

export function ServiceAreaMap({ projects, compact = false }: { projects: PublicProject[]; compact?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false); // touch screens: map takes gestures only after a tap
  const [filter, setFilter] = useState<'all' | ProjectType>('all');
  const [selected, setSelected] = useState<string | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of projects) if (p.townSlug && (filter === 'all' || p.type === filter)) m.set(p.townSlug, (m.get(p.townSlug) ?? 0) + 1);
    return m;
  }, [filter, projects]);

  // Create the map once, in the browser only.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const lib = await import('leaflet');
      if (cancelled || !el.current || map.current) return;
      L.current = lib;
      const touch = window.matchMedia('(pointer: coarse)').matches;
      const home = towns[0];
      const m = lib.map(el.current, {
        center: [home.lat, home.lon], zoom: 10, minZoom: 8, maxZoom: 15,
        scrollWheelZoom: false, // no page-scroll hijacking; click the map first
        dragging: !touch, touchZoom: !touch, tap: false,
        maxBounds: lib.latLngBounds([41.3, -73.6], [42.95, -70.6]),
        attributionControl: true,
      } as Leaflet.MapOptions);
      lib.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
      const area = lib.circle([home.lat, home.lon], { radius: AREA_KM * 1000, color: '#2a62c4', weight: 2, dashArray: '6 6', fillColor: '#2a62c4', fillOpacity: 0.07, interactive: false }).addTo(m);
      m.fitBounds(area.getBounds().extend(lib.latLngBounds(towns.map((t) => [t.lat, t.lon] as [number, number]))), { padding: [12, 12] });
      m.on('click', () => m.scrollWheelZoom.enable());
      m.on('mouseout', () => m.scrollWheelZoom.disable());
      layer.current = lib.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    })();
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  // (Re)draw town markers when the filter changes.
  useEffect(() => {
    const lib = L.current, g = layer.current;
    if (!ready || !lib || !g) return;
    g.clearLayers();
    for (const t of towns) {
      const n = counts.get(t.slug) ?? 0;
      const base = t.tier === 'base';
      const html = `<span class="${styles.pin}${base ? ` ${styles.pinBase}` : ''}${n ? ` ${styles.pinHas}` : ''}">${n ? `<b>${n}</b>` : ''}</span><span class="${styles.pinLabel}">${t.name}${base ? ' · home base' : ''}</span>`;
      const size = n ? 28 : base ? 24 : 18; // generous tap targets
      const icon = lib.divIcon({ className: styles.marker, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
      const mk = lib.marker([t.lat, t.lon], { icon, title: t.name, keyboard: true, riseOnHover: true });
      mk.bindPopup(
        `<strong>${t.name}, MA</strong><br>${base ? 'Our home base.' : 'In our service area.'}${n ? `<br>${n} featured project${n > 1 ? 's' : ''}` : ''}<br><a href="/areas/${t.slug}">Painting in ${t.name}</a> · <a href="/estimate">Get an estimate</a>`,
      );
      mk.on('click', () => setSelected(t.slug));
      g.addLayer(mk);
    }
  }, [ready, counts]);

  function activate() {
    setActive(true);
    const m = map.current;
    if (!m) return;
    m.dragging.enable(); m.touchZoom.enable();
  }

  const sel = towns.find((t) => t.slug === selected);
  const selProjects = projects.filter((p) => p.townSlug === selected && (filter === 'all' || p.type === filter));
  const anyProjects = projects.some((p) => p.townSlug);

  return (
    <div className={styles.wrap}>
      {anyProjects && !compact && (
        <div className={styles.filters} role="group" aria-label="Filter projects by type">
          {filters.map((f) => <button key={f.id} className={styles.chip} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>)}
        </div>
      )}
      <div className={compact ? styles.layoutCompact : styles.layout}>
        <div className={styles.mapBox}>
          <div ref={el} className={styles.map} role="region" aria-label="Map of the towns we serve around Holland, Massachusetts" />
          {!ready && <div className={styles.loading}>Loading map…</div>}
          {ready && !active && (
            <button className={styles.touchCover} onClick={activate}>Tap to explore the map</button>
          )}
        </div>
        {!compact && (
          <aside className={styles.panel} aria-live="polite">
            {sel ? (
              <div className="stack">
                <h3>{sel.name}, MA</h3>
                {selProjects.map((p) => (
                  <Link key={p.slug} href={`/work/${p.slug}`} className={styles.proj}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={styles.swatch} src={coverPhoto(p)?.srcSm ?? coverPhoto(p)?.src} alt="" />
                    <span><strong>{p.title}</strong><br /><span className="muted">{p.size}</span></span>
                  </Link>
                ))}
                {selProjects.length === 0 && <p className="muted">No featured projects here yet. We work throughout {sel.name}.</p>}
                <Link href={`/areas/${sel.slug}`}>Painting in {sel.name}</Link>
              </div>
            ) : (
              <p className="muted">The dashed circle shows our regular service area, about 40 minutes from Holland. Select a town to learn more. Markers show the town, never a home address.</p>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
