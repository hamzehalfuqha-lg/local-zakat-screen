import { useEffect, useRef } from "react";
import { Link, useParams } from "wouter";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useGetCommunity, getGetCommunityQueryKey, type Community, type CommunityMasjid } from "@workspace/api-client-react";
import { COMMUNITY, BRAND, SETUP } from "@workspace/content";

const BRAND_LINE = `${BRAND.tagline}. ${SETUP.underButton}.`;

/** /community/:area — how local masjids are doing together. Masjid pins only; no ranking. */
export default function CommunityPage() {
  const { area = "" } = useParams<{ area: string }>();
  const { data, isLoading, error } = useGetCommunity(area, { query: { queryKey: getGetCommunityQueryKey(area), retry: 1 } });

  if (isLoading) return <p className="p-10 text-muted-foreground">Loading…</p>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-serif text-3xl font-semibold">No community page here yet</h1>
        <p className="mt-3 text-muted-foreground">We don't have a community page for “{area}”. Try /community/gta.</p>
      </div>
    );
  }

  const d = data;

  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-5xl px-5 py-8 md:py-12">
        <div className="flex items-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{d.name} community</p>
          {d.hasDemoData && <span data-testid="badge-demo" className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">{COMMUNITY.demoData}</span>}
        </div>
        <h1 data-testid="text-community-total" className="mt-3 font-serif text-[1.9rem] md:text-[2.6rem] leading-[1.15] font-semibold text-foreground max-w-4xl">
          {COMMUNITY.headline}
        </h1>
        <p data-testid="text-community-sub" className="mt-2 text-lg text-muted-foreground">{COMMUNITY.sub(d.masjidCount, d.name, d.metThisMonth)}</p>
        <div className="arch-rule mt-5 max-w-xs" />

        <CommunityMap community={d} />
        <p className="mt-2 text-sm text-muted-foreground">{COMMUNITY.mapHint} <span className="text-xs">{COMMUNITY.privacy}</span></p>

        <section className="mt-10 grid md:grid-cols-[1.5fr_1fr] gap-8 items-start">
          <div>
            <h2 className="font-serif text-2xl font-semibold">{COMMUNITY.listHeading}</h2>
            <ul data-testid="list-masjids" className="mt-4 divide-y divide-card-border rounded-xl border border-card-border bg-card">
              {d.masjids.map((m) => (
                <li key={m.id} data-testid={`row-masjid-${m.id}`} className="px-4 py-3.5">
                  <p className="font-semibold text-foreground">{m.masjidName}</p>
                  <p className="text-sm text-muted-foreground">{m.placeName}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{COMMUNITY.listNote}</p>
          </div>
          <aside className="rounded-xl border border-primary/25 bg-primary/5 p-6">
            <h2 className="font-serif text-2xl font-semibold">{COMMUNITY.button}</h2>
            <p className="mt-2 text-muted-foreground">{BRAND_LINE}</p>
            <Link href="/" data-testid="button-bring-to-masjid" className="mt-5 block rounded-xl bg-primary text-primary-foreground text-center py-3.5 text-lg font-semibold">
              {COMMUNITY.button}
            </Link>
          </aside>
        </section>
        <p className="mt-10 text-center text-xs text-muted-foreground">{BRAND.name} · {BRAND.verifiedFooter}</p>
      </main>
    </div>
  );
}

function popupHtml(m: CommunityMasjid): string {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const row = (n: number, label: string) => `<div class="cm-row"><strong>${n.toLocaleString("en-US")}</strong> ${label}</div>`;
  return `<div class="cm-pop"><div class="cm-name">${esc(m.masjidName)}</div><div class="cm-place">${esc(m.placeName)}</div>
    ${row(m.metThisMonth, COMMUNITY.popup.met(m.metThisMonth))}
    ${row(m.scansThisMonth, COMMUNITY.popup.scans(m.scansThisMonth))}
    ${row(m.openNeeds, COMMUNITY.popup.open(m.openNeeds))}</div>`;
}

const pin = L.divIcon({
  className: "cm-pin",
  html: `<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1z" fill="hsl(186 52% 22%)" stroke="#fff" stroke-width="2"/><path d="M10 21v-5a6 6 0 0 1 12 0v5z" fill="#f3ead8"/></svg>`,
  iconSize: [32, 42],
  iconAnchor: [16, 41],
  popupAnchor: [0, -36],
});

function CommunityMap({ community }: { community: Community }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { scrollWheelZoom: false }).setView([community.center.lat, community.center.lng], community.center.zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const markers = community.masjids.map((m) =>
      L.marker([m.lat, m.lng], { icon: pin, title: m.masjidName, alt: m.masjidName }).bindPopup(popupHtml(m)).addTo(map),
    );
    if (markers.length > 1) map.fitBounds(L.featureGroup(markers).getBounds().pad(0.15));
    return () => { map.remove(); };
  }, [community]);
  return <div ref={el} data-testid="map-community" className="mt-6 h-[380px] md:h-[460px] w-full overflow-hidden rounded-xl border border-card-border z-0" />;
}
