"use client";

import { useState } from "react";
import { Moon, Plus, Save, Sun, X } from "lucide-react";
import { localDate, type Period, type Reading, readingDate } from "@/lib/readings";

export type ReadingInput = { value: number; period: Period; timestamp: number; notes?: string };

export function ReadingForm({ editing, onCancel, onSave }: { editing: Reading | null; onCancel: () => void; onSave: (input: ReadingInput) => Promise<void> }) {
  const [period, setPeriod] = useState<Period>(editing?.period ?? "morning");
  const [date, setDate] = useState(editing ? readingDate(editing.timestamp) : localDate(new Date()));
  const [value, setValue] = useState(editing ? String(editing.value) : "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <section className="panel form-panel" aria-labelledby="entry-title">
    <div className="panel-heading"><div><span className="eyebrow">YOUR DAILY CHECK-IN</span><h2 id="entry-title">{editing ? "Edit reading" : "Log a reading"}</h2><p>A little consistency goes a long way.</p></div><div className="icon-box"><Plus size={21} /></div></div>
    <form onSubmit={async (event) => {
      event.preventDefault(); setError("");
      if (!date || !value || !Number.isFinite(Number(value)) || Number(value) <= 0) { setError("Enter a valid date and a glucose value greater than zero."); return; }
      setBusy(true);
      try {
        await onSave({ value: Number(value), period, timestamp: new Date(`${date}T12:00:00`).getTime(), notes: notes.trim() || undefined });
        if (!editing) { setValue(""); setNotes(""); }
      } catch (err) { setError(err instanceof Error ? err.message : "Could not save your reading. Please try again."); }
      finally { setBusy(false); }
    }}>
      <fieldset className="period-field"><legend>Time of day</legend><div className="period-options">
        {(["morning", "evening"] as const).map((item) => <button key={item} type="button" aria-pressed={period === item} onClick={() => setPeriod(item)} className={`period-button ${item} ${period === item ? "selected" : ""}`}>{item === "morning" ? <Sun size={18} /> : <Moon size={18} />}{item === "morning" ? "Morning" : "Evening"}</button>)}
      </div></fieldset>
      <div className="form-row"><div><label htmlFor="reading-date">Date</label><input id="reading-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></div><div><label htmlFor="reading-value">Glucose <span>(mmol/L)</span></label><input id="reading-value" type="number" inputMode="decimal" step="0.1" min="0.1" placeholder="e.g. 5.8" value={value} onChange={(event) => setValue(event.target.value)} required /></div></div>
      <label htmlFor="reading-notes">Notes <span>(optional)</span></label><textarea id="reading-notes" placeholder="e.g. Fasting or after a light dinner" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="form-actions"><button className="primary-button" type="submit" disabled={busy}><Save size={18} />{busy ? "Saving..." : editing ? "Save changes" : "Save reading"}</button>{editing && <button type="button" className="secondary-button" onClick={onCancel}><X size={18} />Cancel</button>}</div>
    </form>
  </section>;
}
