export type Period = "morning" | "evening";
export type Reading = { _id: string; value: number; period: Period; timestamp: number; notes?: string; _creationTime?: number };
export type Filters = { period: Period | "all"; from: string; to: string };

export function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function dateStart(date: string) { return new Date(`${date}T00:00:00`).getTime(); }
export function dateEnd(date: string) { return new Date(`${date}T23:59:59.999`).getTime(); }
export function dateRange(days: number, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1);
  return { from: dateStart(localDate(start)), to: dateEnd(localDate(now)) };
}
export function dayList(start: number, end: number) {
  const days: string[] = [];
  const date = new Date(start);
  date.setHours(12, 0, 0, 0);
  const endDate = localDate(new Date(end));
  while (localDate(date) <= endDate) {
    days.push(localDate(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
}
export function displayDate(value: string | number, options?: Intl.DateTimeFormatOptions) {
  const date = typeof value === "string" ? new Date(`${value}T12:00:00`) : new Date(value);
  return date.toLocaleDateString(undefined, options ?? { month: "short", day: "numeric", year: "numeric" });
}
export function periodLabel(period: Period) { return period === "morning" ? "Morning" : "Evening"; }
export function readingDate(timestamp: number) { return localDate(new Date(timestamp)); }
export function filterBounds(filters: Filters) {
  return { from: filters.from ? dateStart(filters.from) : undefined, to: filters.to ? dateEnd(filters.to) : undefined };
}
export function validFilters(filters: Filters) { return !filters.from || !filters.to || filters.from <= filters.to; }
export function sortReadings(readings: Reading[]) {
  return [...readings].sort((a, b) => b.timestamp - a.timestamp || (b._creationTime ?? 0) - (a._creationTime ?? 0) || b._id.localeCompare(a._id));
}
export type ReadingDay = { date: string; morning: Reading[]; evening: Reading[] };
export function groupReadings(readings: Reading[]): ReadingDay[] {
  const groups = new Map<string, ReadingDay>();
  for (const reading of sortReadings(readings)) {
    const date = readingDate(reading.timestamp);
    const day = groups.get(date) ?? { date, morning: [], evening: [] };
    day[reading.period].push(reading);
    groups.set(date, day);
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
}
export function summary(readings: Reading[], days: number) {
  const latest = sortReadings(readings)[0];
  const average = readings.length ? readings.reduce((total, reading) => total + reading.value, 0) / readings.length : undefined;
  const slots = new Set(readings.map((reading) => `${readingDate(reading.timestamp)}:${reading.period}`));
  return { latest, average, consistency: readings.length ? Math.min(100, Math.round(slots.size / (days * 2) * 100)) : 0 };
}
export function chartData(readings: Reading[], start: number, end: number) {
  const days = dayList(start, end);
  const grouped = new Map<string, { date: string; morning?: number; evening?: number }>(days.map((date) => [date, { date }]));
  for (const reading of sortReadings(readings).reverse()) {
    const day = grouped.get(readingDate(reading.timestamp));
    if (day) day[reading.period] = reading.value;
  }
  return [...grouped.values()];
}
export function chartDomain(readings: Reading[]) {
  const values = readings.map((reading) => reading.value);
  if (!values.length) return [0, 10];
  const min = Math.min(0, ...values);
  const max = Math.max(10, ...values);
  return [Math.floor(min), Math.ceil(max)];
}
export function csvEscape(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export function makeCsv(readings: Reading[]) {
  return "\uFEFF" + [
    ["Date", "Morning (mmol/L)", "Morning notes", "Evening (mmol/L)", "Evening notes"].map(csvEscape).join(","),
    ...groupReadings(readings).map((day) => [day.date, day.morning.map((reading) => reading.value).join("\n"), day.morning.map((reading) => reading.notes ?? "").join("\n"), day.evening.map((reading) => reading.value).join("\n"), day.evening.map((reading) => reading.notes ?? "").join("\n")].map(csvEscape).join(",")),
  ].join("\r\n");
}
export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
