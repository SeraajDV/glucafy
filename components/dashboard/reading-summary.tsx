import { Activity, CalendarCheck2, Droplets } from "lucide-react";
import { displayDate, periodLabel, summary, type Reading } from "@/lib/readings";

export function ReadingSummary({ readings, days, loading }: { readings: Reading[]; days: number; loading: boolean }) {
  const stats = summary(readings, days);
  return <section className="summary-grid" aria-label="Glucose summary" aria-busy={loading}>
    <article className="panel stat-card"><div className="stat-icon"><Droplets size={21} /></div><div><p>Latest reading</p><strong>{loading ? "…" : stats.latest ? stats.latest.value : "—"} <small>{stats.latest && "mmol/L"}</small></strong><span>{loading ? "Loading readings" : stats.latest ? `${periodLabel(stats.latest.period)} · ${displayDate(stats.latest.timestamp, { month: "short", day: "numeric" })}` : "No readings in this window"}</span></div></article>
    <article className="panel stat-card"><div className="stat-icon evening"><Activity size={21} /></div><div><p>Average glucose</p><strong>{loading ? "…" : stats.average !== undefined ? stats.average.toFixed(1) : "—"} <small>{stats.average !== undefined && "mmol/L"}</small></strong><span>{loading ? "Loading readings" : `Across ${readings.length} ${readings.length === 1 ? "reading" : "readings"} in ${days} days`}</span></div></article>
    <article className="panel stat-card"><div className="stat-icon consistency"><CalendarCheck2 size={21} /></div><div><p>Logging consistency</p><strong>{loading ? "…" : readings.length ? `${stats.consistency}%` : "—"}</strong><span>{loading ? "Loading readings" : "Morning + evening slots logged"}</span></div></article>
  </section>;
}
