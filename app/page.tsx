"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Authenticated, AuthLoading, Unauthenticated, useConvex, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { Activity, ArrowRight, CalendarDays, Check, Droplets, HeartPulse, ShieldCheck } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { GlucoseChart } from "@/components/glucose-chart";
import { ReadingForm, type ReadingInput } from "@/components/dashboard/reading-form";
import { ReadingHistory } from "@/components/dashboard/reading-history";
import { ReadingSummary } from "@/components/dashboard/reading-summary";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { dateRange, download, filterBounds, localDate, makeCsv, readingDate, validFilters, type Filters, type Reading } from "@/lib/readings";

export default function Home() {
  return <div className="app-shell"><header className="site-header"><div className="header-inner"><Link href="/" className="brand" aria-label="Glucafy home"><span className="brand-mark"><Activity size={24} /></span><span>Glucafy<span>.</span></span></Link><div className="header-actions"><ThemeSwitcher /><Authenticated><UserButton /></Authenticated></div></div></header><main className="main-content"><AuthLoading><div className="auth-loading" role="status">Getting things ready…</div></AuthLoading><Unauthenticated><Welcome /></Unauthenticated><Authenticated><Dashboard /></Authenticated></main><footer className="site-footer"><span><Activity size={15} /> Glucafy</span><p>Small steps. A clearer picture.</p></footer></div>;
}

function Welcome() {
  return <section className="welcome"><div className="welcome-copy"><span className="welcome-label"><span /> A LITTLE MORE CLARITY, EVERY DAY.</span><h1>Your glucose.<br /><em>Clearly.</em></h1><p>Make room for a calmer routine. Track your morning and evening readings and see the bigger picture, one day at a time.</p><div className="welcome-actions"><SignInButton mode="modal"><button className="primary-button">Sign in <ArrowRight size={19} /></button></SignInButton><SignUpButton mode="modal"><button className="secondary-button">Create an account</button></SignUpButton></div><div className="welcome-trust"><ShieldCheck size={18} /> Your readings are personal. Let’s keep them that way.</div></div><div className="welcome-visual" aria-hidden="true"><div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" /><div className="visual-card"><div className="visual-card-title"><span className="icon-box"><HeartPulse size={22} /></span><div><strong>A little better, together.</strong><span>One reading at a time.</span></div></div><div className="visual-line"><svg viewBox="0 0 280 100" fill="none"><path d="M0 75H35L65 48L95 62L130 28L162 48L194 20L230 34L280 15" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><path d="M0 95H280" stroke="currentColor" strokeOpacity=".16" strokeDasharray="4 5" /></svg></div><div className="visual-days"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span></div></div><div className="floating-chip"><span><Droplets size={19} /></span><div><strong>Make it a habit.</strong><small>Morning. Evening. You.</small></div></div></div></section>;
}

function Dashboard() {
  const [days, setDays] = useState(14);
  const [today, setToday] = useState(() => localDate(new Date()));
  useEffect(() => { const id = setInterval(() => setToday(localDate(new Date())), 60_000); return () => clearInterval(id); }, []);
  const range = dateRange(days, new Date(`${today}T12:00:00`));
  const trend = useQuery(api.readings.getReadingsInRange, range);
  const [filters, setFilters] = useState<Filters>({ period: "all", from: "", to: "" });
  const valid = validFilters(filters);
  const bounds = filterBounds(filters);
  const history = usePaginatedQuery(api.readings.listReadings, valid ? { ...bounds, period: filters.period === "all" ? undefined : filters.period } : "skip", { initialNumItems: 11 });
  const { loadMore } = history;
  const historyResults = history.results;
  const historyLast = historyResults.at(-1);
  const historyPrevious = historyResults.at(-2);
  const historyComplete = history.status === "Exhausted";
  useEffect(() => {
    if (history.status === "CanLoadMore" && historyLast && historyPrevious && readingDate(historyLast.timestamp) === readingDate(historyPrevious.timestamp)) loadMore(1);
  }, [history.status, historyLast, historyPrevious, loadMore]);
  const visibleHistory = historyComplete || !historyLast || !historyPrevious ? historyResults : historyResults.filter((reading) => readingDate(reading.timestamp) !== readingDate(historyLast.timestamp));
  const log = useMutation(api.readings.logReading);
  const update = useMutation(api.readings.updateReading);
  const remove = useMutation(api.readings.deleteReading);
  const convex = useConvex();
  const [editing, setEditing] = useState<Reading | null>(null);
  const [deleting, setDeleting] = useState<Reading | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const [exportError, setExportError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const editRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (deleting) dialog.current?.showModal(); else dialog.current?.close(); }, [deleting]);
  useEffect(() => { if (editing) editRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [editing]);
  async function save(input: ReadingInput) {
    setMessage(""); setError("");
    if (editing) { await update({ id: editing._id as Id<"glucoseReadings">, ...input }); setEditing(null); setMessage("Reading updated."); }
    else { await log(input); setMessage("Reading saved. Nice work showing up for yourself!"); }
  }
  async function exportData(format: "csv" | "pdf") {
    setExporting(format); setExportError("");
    try {
      const records: Reading[] = [];
      let cursor: string | undefined;
      do {
        const result = await convex.query(api.readings.exportReadings, { ...bounds, period: filters.period === "all" ? undefined : filters.period, cursor });
        records.push(...result.page);
        cursor = result.next ?? undefined;
      } while (cursor);
      if (!records.length) { setExportError("No readings match these filters to export."); return; }
      if (format === "csv") download(new Blob([makeCsv(records)], { type: "text/csv;charset=utf-8" }), `glucafy-readings-${today}.csv`);
      else { const { makePdf } = await import("@/lib/reading-pdf"); download(new Blob([new Uint8Array(await makePdf(records, filters))], { type: "application/pdf" }), `glucafy-readings-${today}.pdf`); }
      setMessage(`${format.toUpperCase()} export downloaded.`); 
    } catch (err) { setExportError(err instanceof Error ? err.message : "Could not export your readings. Please try again."); }
    finally { setExporting(null); }
  }
  return <><div className="dashboard-intro"><div><span className="eyebrow"><span /> YOUR HEALTH, ONE DAY AT A TIME</span><h1>Good to see you<span>.</span></h1><p>Make a little time for yourself. Here’s your glucose at a glance.</p></div><div className="today"><CalendarDays size={18} /><span>{new Date(`${today}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span></div></div>
    {message && <p className="feedback success" role="status"><Check size={18} />{message}</p>}
    {error && <p className="feedback error" role="alert">{error}</p>}
    <ReadingSummary readings={trend?.readings ?? []} days={days} loading={trend === undefined} />
    {trend?.truncated && <p className="feedback error" role="alert">This window contains more than 2,000 readings; chart and summary show the latest 2,000. History and exports include all matching records.</p>}
    <div className="dashboard-grid"><div ref={editRef}><ReadingForm key={editing?._id ?? "new"} editing={editing} onCancel={() => setEditing(null)} onSave={save} /></div><GlucoseChart readings={trend?.readings ?? []} start={range.from} end={range.to} days={days} onDays={setDays} /></div>
    <ReadingHistory filters={filters} setFilters={(next) => { setFilters(next); setExportError(""); }} readings={valid ? visibleHistory : []} loading={valid && history.status === "LoadingFirstPage"} isDone={historyComplete} loadMore={() => history.loadMore(10)} onEdit={(reading) => { setEditing(reading); setMessage(""); }} onDelete={setDeleting} onExport={exportData} exporting={exporting} error={exportError} />
    <dialog ref={dialog} className="delete-dialog" onCancel={() => setDeleting(null)}><h2>Delete this reading?</h2><p>This removes it from your history and exports. It can’t be undone.</p><div><button className="secondary-button" onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</button><button className="danger-button" disabled={deleteBusy} onClick={async () => { if (!deleting) return; setDeleteBusy(true); setError(""); try { await remove({ id: deleting._id as Id<"glucoseReadings"> }); if (editing?._id === deleting._id) setEditing(null); setDeleting(null); setMessage("Reading deleted."); } catch (err) { setError(err instanceof Error ? err.message : "Could not delete reading."); setDeleting(null); } finally { setDeleteBusy(false); } }}>{deleteBusy ? "Deleting..." : "Delete reading"}</button></div></dialog>
  </>;
}
