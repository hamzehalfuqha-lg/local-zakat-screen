import { useParams } from "wouter";
import { getGetAdminDashboardQueryKey, useGetAdminDashboard } from "@workspace/api-client-react";
import { DashboardArt } from "@/components/illustrations";
import { money } from "@/lib/fmt";

function Stat({ value, label, testId, strong }: { value: string | number; label: string; testId: string; strong?: boolean }) {
  return (
    <div className="rounded-2xl bg-card border border-card-border p-5">
      <p data-testid={testId} className={`font-serif text-4xl font-semibold ${strong ? "text-primary" : "text-foreground"}`}>{value}</p>
      <p className="text-sm text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

export default function AdminPage() {
  const { token = "" } = useParams<{ token: string }>();
  const { data, isLoading, isError, refetch } = useGetAdminDashboard(token, {
    query: { enabled: !!token, queryKey: getGetAdminDashboardQueryKey(token), retry: 1 },
  });
  const max = Math.max(1, ...(data?.daily ?? []).map((d) => d.scans));
  const name = (data?.board as { masjidName?: string; placeName?: string } | undefined)?.masjidName
    ?? (data?.board as { placeName?: string } | undefined)?.placeName ?? "Your screen";

  return (
    <div className="min-h-[100dvh] bg-background font-sans">
      <div className="max-w-5xl mx-auto px-5 py-10">
        <div className="flex items-center gap-5">
          <DashboardArt className="h-20 w-auto shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Private impact page</p>
            <h1 data-testid="text-admin-title" className="font-serif text-3xl md:text-4xl font-semibold truncate">{isLoading ? "Loading…" : name}</h1>
          </div>
        </div>
        <div className="arch-rule my-6" />

        {isLoading && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="state-loading">
            {[0, 1, 2, 3].map((k) => <div key={k} className="h-28 rounded-2xl bg-card border border-card-border animate-pulse" />)}
          </div>
        )}
        {(isError || (!isLoading && !data)) && (
          <div data-testid="state-error" className="rounded-2xl bg-card border border-card-border p-8 text-center">
            <p className="font-serif text-2xl font-semibold">This link doesn't open a dashboard.</p>
            <p className="text-muted-foreground mt-2">Check you copied the whole private link.</p>
            <button data-testid="button-retry" onClick={() => refetch()} className="mt-5 rounded-full bg-primary text-primary-foreground px-5 h-10 font-semibold">Try again</button>
          </div>
        )}
        {data && (
          <div className="space-y-8 fade-in">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat strong testId="text-met-on-screen" value={data.stats.metOnScreen} label="needs met that were scanned here" />
              <Stat testId="text-met-month" value={data.stats.metThisMonth} label="needs met nearby this month" />
              <Stat testId="text-scans-month" value={data.stats.scansThisMonth} label="scans this month" />
              <Stat testId="text-people-month" value={data.stats.uniquePeopleThisMonth} label="different people scanned" />
            </div>
            <div className="grid md:grid-cols-[2fr_1fr] gap-3">
              <section className="rounded-2xl bg-card border border-card-border p-5">
                <h2 className="font-semibold">Scans, last 28 days</h2>
                <div className="mt-4 h-36 flex items-end gap-[3px]" data-testid="chart-daily">
                  {data.daily.map((d) => (
                    <div key={d.date} title={`${d.date}: ${d.scans}`} className="flex-1 rounded-t bg-primary/80 hover:bg-accent transition-colors" style={{ height: `${Math.max(3, (d.scans / max) * 100)}%` }} />
                  ))}
                </div>
              </section>
              <section className="rounded-2xl bg-card border border-card-border p-5 flex flex-col">
                <h2 className="font-semibold">Raised for needs shown here</h2>
                <p data-testid="text-raised" className="font-serif text-4xl font-semibold text-primary mt-3">{money(data.raised.amount, data.raised.currency)}</p>
                <p className="text-sm text-muted-foreground mt-1">across {data.raised.needCount} needs · {data.stats.openNeeds} still open</p>
              </section>
            </div>
            <section className="rounded-2xl bg-card border border-card-border overflow-hidden">
              <h2 className="font-semibold px-5 pt-5 pb-3">Needs on your screen</h2>
              {data.needs.length === 0 ? <p className="px-5 pb-5 text-muted-foreground">No needs yet.</p> : (
                <ul>
                  {data.needs.map((n) => (
                    <li key={n.id} data-testid={`row-need-${n.id}`} className="px-5 py-4 border-t border-card-border flex flex-col md:flex-row md:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium leading-snug">{n.sentence}</p>
                        <p className="text-xs uppercase tracking-wider text-muted-foreground mt-1">{n.neighbourhood}</p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 text-sm">
                        <span className="text-muted-foreground">{n.scans} scans</span>
                        <div className="w-28 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: `${Math.min(100, n.percentFunded)}%` }} /></div>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${n.status === "met" ? "almost-tag" : "bg-muted text-muted-foreground"}`}>{n.status === "met" ? "Met" : `${Math.round(n.percentFunded)}%`}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <p className="text-xs text-muted-foreground">Scan counts stay on this page. They are never shown on the screen.</p>
          </div>
        )}
      </div>
    </div>
  );
}
