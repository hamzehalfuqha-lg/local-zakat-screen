import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListOpsBoards,
  getListOpsBoardsQueryKey,
  useGetStats,
  getGetStatsQueryKey,
  useSetBoardApproval,
  useResetAdminLink,
  useGetOutbox,
  getGetOutboxQueryKey,
  useSimulateNeedMet,
} from "@workspace/api-client-react";
import { PhonePreview } from "@/components/phone-preview";
import { adminUrl } from "@/lib/format";

const KEY = "zs_ops_pw";

function when(d: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Operator page: approve boards, reissue admin links, see all scan stats. Password = OPS_PASSWORD secret. */
export default function Ops() {
  const [pw, setPw] = useState(() => sessionStorage.getItem(KEY) ?? "");
  const [input, setInput] = useState("");
  const [newLink, setNewLink] = useState<{ id: string; url: string } | null>(null);
  const qc = useQueryClient();
  const headers = { "x-ops-password": pw };
  const enabled = !!pw;

  const request = { headers };
  const boardsKey = [...getListOpsBoardsQueryKey(), pw];
  const boards = useListOpsBoards({ request, query: { queryKey: boardsKey, enabled, retry: false } });
  const stats = useGetStats({ request, query: { queryKey: [...getGetStatsQueryKey(), pw], enabled, retry: false, refetchInterval: 30_000 } });
  const outboxKey = [...getGetOutboxQueryKey(), pw];
  const outbox = useGetOutbox({ request, query: { queryKey: outboxKey, enabled, retry: false, refetchInterval: 30_000 } });
  const simulate = useSimulateNeedMet({ request });
  const [previewId, setPreviewId] = useState<number | null>(null);
  const approve = useSetBoardApproval({ request });
  const reset = useResetAdminLink({ request });

  const authError = boards.error;
  const signedIn = enabled && !!boards.data;

  if (!signedIn) {
    return (
      <div className="min-h-[100dvh] grid place-items-center px-6">
        <form
          className="w-full max-w-sm rounded-xl border border-card-border bg-card p-7"
          onSubmit={(e) => { e.preventDefault(); sessionStorage.setItem(KEY, input); setPw(input); }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Ops</p>
          <h1 className="font-serif text-3xl font-semibold mt-1">Operator sign-in</h1>
          <input type="password" data-testid="input-ops-password" autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ops password"
            className="mt-5 w-full rounded-md border border-input bg-background px-3.5 py-2.5" />
          {authError && <p data-testid="text-ops-error" className="mt-3 text-sm text-destructive">{authError.data?.error ?? "Could not sign in."}</p>}
          <button type="submit" data-testid="button-ops-signin" className="mt-4 w-full rounded-md bg-primary text-primary-foreground py-2.5 font-semibold">Sign in</button>
        </form>
      </div>
    );
  }

  const th = "text-left text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground px-3 py-2";
  const td = "px-3 py-2.5 border-t border-card-border align-top";

  return (
    <div className="min-h-[100dvh] w-full">
      <div className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Ops</p>
            <h1 className="font-serif text-4xl font-semibold mt-1">Boards and scans</h1>
          </div>
          <button type="button" className="text-sm text-muted-foreground underline" onClick={() => { sessionStorage.removeItem(KEY); setPw(""); setInput(""); }}>Sign out</button>
        </div>
        <p className="text-muted-foreground mt-2">New boards are unlisted. Only approved boards may appear on public pages.</p>

        {newLink && (
          <div className="mt-6 rounded-lg border-2 border-primary/40 bg-card p-4">
            <p className="text-sm font-semibold">New admin link (shown once; the old link no longer works):</p>
            <input readOnly value={newLink.url} onFocus={(e) => e.target.select()} className="mt-2 w-full rounded-md border border-input px-3 py-2 font-mono text-xs" data-testid="text-new-admin-link" />
          </div>
        )}

        <div className="mt-6 overflow-x-auto rounded-xl border border-card-border bg-card">
          <table className="w-full text-sm">
            <thead><tr><th className={th}>Masjid</th><th className={th}>Code</th><th className={th}>Last seen</th><th className={`${th} text-right`}>Scans</th><th className={th}>Listing</th><th className={th} /></tr></thead>
            <tbody>
              {boards.data!.map((b) => (
                <tr key={b.id} data-testid={`row-ops-board-${b.id}`}>
                  <td className={td}><span className="font-semibold">{b.masjidName}</span><div className="text-xs text-muted-foreground">{b.placeName} · {b.layout}{b.paused ? " · paused" : ""}</div></td>
                  <td className={`${td} font-mono`}>{b.shortCode}</td>
                  <td className={td}>{when(b.lastSeenAt)}</td>
                  <td className={`${td} text-right font-semibold`}>{b.scans}</td>
                  <td className={td}>
                    <button type="button" data-testid={`button-approve-${b.id}`}
                      onClick={() => approve.mutate({ boardId: b.id, data: { approved: !b.approved } }, { onSuccess: () => qc.invalidateQueries({ queryKey: boardsKey }) })}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${b.approved ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>
                      {b.approved ? "Approved" : "Unlisted · approve"}
                    </button>
                  </td>
                  <td className={td}>
                    <button type="button" className="text-xs underline text-muted-foreground"
                      onClick={() => { if (confirm(`Issue a new admin link for ${b.masjidName}? The old link will stop working.`)) reset.mutate({ boardId: b.id }, { onSuccess: (r) => setNewLink({ id: b.id, url: adminUrl(r.adminToken) }) }); }}>
                      New admin link
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {outbox.data && (
          <section className="mt-10" data-testid="section-outbox">
            <h2 className="font-serif text-2xl font-semibold">Outbox</h2>
            <p className="text-sm text-muted-foreground mt-1">"Need met" messages. Nothing is sent yet: no SMS or WhatsApp provider is connected. Numbers are never shown here.</p>

            {outbox.data.followedNeeds.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-card-border bg-card">
                <table className="w-full text-sm">
                  <thead><tr><th className={th}>Followed need</th><th className={`${th} text-right`}>Funded</th><th className={`${th} text-right`}>Followers</th><th className={`${th} text-right`}>Waiting</th><th className={th} /></tr></thead>
                  <tbody>
                    {outbox.data.followedNeeds.map((f) => (
                      <tr key={f.campaignId} data-testid={`row-followed-${f.campaignId}`}>
                        <td className={td}>{f.title}<div className="text-xs text-muted-foreground font-mono">{f.campaignId}</div></td>
                        <td className={`${td} text-right`}>{Math.round(f.percentFunded)}%</td>
                        <td className={`${td} text-right font-semibold`}>{f.followers}</td>
                        <td className={`${td} text-right`}>{f.pending}</td>
                        <td className={td}>
                          {f.pending > 0 && (
                            <button type="button" data-testid={`button-simulate-${f.campaignId}`} disabled={simulate.isPending}
                              onClick={() => simulate.mutate({ data: { campaignId: f.campaignId } }, { onSuccess: () => qc.invalidateQueries({ queryKey: outboxKey }) })}
                              className="whitespace-nowrap rounded-md border border-accent/60 px-3 py-1 text-xs font-semibold text-accent">
                              Demo: mark as met
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {outbox.data.messages.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No messages yet. They appear here when a followed need reaches 100%.</p>
            ) : (
              <div className="mt-5 grid md:grid-cols-[1fr_320px] gap-6 items-start">
                <ul className="space-y-3">
                  {outbox.data.messages.map((m) => {
                    const active = (previewId ?? outbox.data!.messages[0]!.id) === m.id;
                    return (
                      <li key={m.id}>
                        <button type="button" data-testid={`button-outbox-${m.id}`} onClick={() => setPreviewId(m.id)}
                          className={`w-full text-left rounded-xl border bg-card p-4 ${active ? "border-primary" : "border-card-border"}`}>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-foreground">{m.masjidName}</span>
                            <span className="text-muted-foreground">· {when(m.createdAt)}</span>
                            <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 font-semibold text-muted-foreground">
                              {m.status === "not_sent" ? "In outbox · not sent" : m.status === "sent" ? "Sent" : "Failed"}
                            </span>
                            {m.simulated && <span className="rounded-full bg-accent/15 px-2 py-0.5 font-semibold text-accent">Demo</span>}
                          </div>
                          <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{m.body}</p>
                          <p className="mt-1 text-xs text-muted-foreground">To: a follower (number hidden)</p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="md:sticky md:top-6" data-testid="phone-preview">
                  {(() => {
                    const m = outbox.data!.messages.find((x) => x.id === previewId) ?? outbox.data!.messages[0]!;
                    return <PhonePreview sender={m.masjidName} body={m.body} time={new Date(m.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} />;
                  })()}
                </div>
              </div>
            )}
          </section>
        )}

        {stats.data && (
          <>
            <h2 className="font-serif text-2xl font-semibold mt-10">Scans by need <span className="text-base text-muted-foreground font-sans">({stats.data.totalScans} total, including demo data)</span></h2>
            <div className="mt-3 overflow-x-auto rounded-xl border border-card-border bg-card">
              <table className="w-full text-sm">
                <thead><tr><th className={th}>Need</th><th className={th}>Masjid</th><th className={`${th} text-right`}>Scans</th></tr></thead>
                <tbody>
                  {stats.data.needs.map((n) => (
                    <tr key={`${n.boardId}-${n.campaignId}`}>
                      <td className={td}>{n.title}<div className="text-xs text-muted-foreground font-mono">{n.campaignId}</div></td>
                      <td className={td}>{n.masjidName}</td>
                      <td className={`${td} text-right font-semibold`}>{n.scans}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Last scans: {stats.data.boards.map((b) => `${b.masjidName} ${when(b.lastScanAt)}`).join(" · ")}</p>
          </>
        )}
      </div>
    </div>
  );
}
