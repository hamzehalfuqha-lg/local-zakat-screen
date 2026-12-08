import { useGetStats, getGetStatsQueryKey } from "@workspace/api-client-react";

function when(d: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function Stats() {
  const { data, isLoading, error } = useGetStats({
    query: { queryKey: getGetStatsQueryKey(), refetchInterval: 30_000 },
  });

  const th = "text-left text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground px-3 py-2";
  const td = "px-3 py-2.5 border-t border-card-border align-top";

  return (
    <div className="min-h-[100dvh] w-full">
      <div className="mx-auto max-w-4xl px-5 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">QR scans</p>
        <h1 className="font-serif text-4xl font-semibold mt-2">Stats</h1>
        <p className="text-muted-foreground mt-2">Repeat scans from the same phone within 10 seconds count once. Refreshes every 30 seconds.</p>

        {isLoading && <p className="mt-8 text-muted-foreground">Loading…</p>}
        {error && <p className="mt-8 text-destructive">Could not load stats.</p>}
        {data && (
          <>
            <p data-testid="text-total-scans" className="mt-8 font-serif text-5xl font-semibold">
              {data.totalScans} <span className="text-2xl text-muted-foreground">scans</span>
            </p>

            <h2 className="font-serif text-2xl font-semibold mt-10">By board</h2>
            <div className="mt-3 overflow-x-auto rounded-xl border border-card-border bg-card">
              <table className="w-full text-sm">
                <thead><tr><th className={th}>Masjid</th><th className={th}>Board</th><th className={`${th} text-right`}>Scans</th><th className={th}>Last scan</th></tr></thead>
                <tbody>
                  {data.boards.length === 0 && <tr><td className={td} colSpan={4}>No scans yet.</td></tr>}
                  {data.boards.map((b) => (
                    <tr key={b.boardId} data-testid={`row-board-${b.boardId}`}>
                      <td className={`${td} font-semibold`}>{b.masjidName}</td>
                      <td className={`${td} font-mono text-xs`}>{b.boardId}</td>
                      <td className={`${td} text-right font-semibold`}>{b.scans}</td>
                      <td className={td}>{when(b.lastScanAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 className="font-serif text-2xl font-semibold mt-10">By need</h2>
            <div className="mt-3 overflow-x-auto rounded-xl border border-card-border bg-card">
              <table className="w-full text-sm">
                <thead><tr><th className={th}>Need</th><th className={th}>Masjid</th><th className={`${th} text-right`}>Scans</th></tr></thead>
                <tbody>
                  {data.needs.length === 0 && <tr><td className={td} colSpan={3}>No scans yet.</td></tr>}
                  {data.needs.map((n) => (
                    <tr key={`${n.boardId}-${n.campaignId}`} data-testid={`row-need-${n.boardId}-${n.campaignId}`}>
                      <td className={td}>{n.title}<div className="text-xs text-muted-foreground font-mono">{n.campaignId}</div></td>
                      <td className={td}>{n.masjidName}</td>
                      <td className={`${td} text-right font-semibold`}>{n.scans}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
