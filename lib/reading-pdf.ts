import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { displayDate, groupReadings, periodLabel, summary, type Filters, type Reading } from "./readings";

const fontFiles = ["latin", "latin-ext", "greek", "cyrillic"];
type Font = { pdf: PDFFont; chars: Set<number> };
type Piece = { text: string; font: Font };
const ink = rgb(.12, .19, .23), muted = rgb(.32, .41, .45), teal = rgb(.06, .46, .43), line = rgb(.86, .90, .91), pale = rgb(.94, .97, .97);

export async function makePdf(readings: Reading[], filters: Filters, loadFont?: (name: string) => Promise<Uint8Array>) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Glucafy | Glucose reading report");
  doc.setAuthor("Glucafy");
  const fonts: Font[] = [];
  for (const name of fontFiles) {
    const data = loadFont ? await loadFont(name) : await fetch(`/fonts/noto-sans-${name}.woff2`).then((response) => { if (!response.ok) throw new Error("Could not load the PDF font."); return response.arrayBuffer(); });
    const pdf = await doc.embedFont(data, { subset: false });
    fonts.push({ pdf, chars: new Set(pdf.getCharacterSet()) });
  }
  const getFont = (char: string) => fonts.find((font) => font.chars.has(char.codePointAt(0)!));
  const pieces = (text: string): Piece[] => {
    const output: Piece[] = [];
    for (const char of text.replace(/\r\n?/g, "\n")) {
      const font = getFont(char);
      if (char !== "\n" && !font) unsupported = true;
      const chosen = font ?? fonts[0];
      const value = char === "\n" || font ? char : "?";
      const previous = output[output.length - 1];
      if (previous && previous.font === chosen) previous.text += value; else output.push({ text: value, font: chosen });
    }
    return output;
  };
  const width = (value: Piece[]) => value.reduce((total, piece) => total + piece.font.pdf.widthOfTextAtSize(piece.text, 10), 0);
  const wrap = (text: string, max: number): Piece[][] => {
    const lines: Piece[][] = [[]];
    let remaining = max;
    for (const token of text.replace(/\r\n?/g, "\n").split(/(\s+)/)) {
      if (token.includes("\n")) { lines.push([]); remaining = max; continue; }
      if (!token) continue;
      if (width(pieces(token)) > remaining && lines[lines.length - 1].length && token.trim()) { lines.push([]); remaining = max; }
      for (const char of token) {
        const part = pieces(char);
        if (width(part) > remaining && lines[lines.length - 1].length) { lines.push([]); remaining = max; }
        const current = lines[lines.length - 1];
        const previous = current[current.length - 1];
        if (previous && previous.font === part[0].font) previous.text += part[0].text; else current.push(part[0]);
        remaining -= width(part);
      }
    }
    return lines;
  };
  let unsupported = false;
  const pageList: PDFPage[] = [];
  const widthPage = 595.28, height = 841.89, margin = 44, bottom = 64;
  let y = 0;
  let page: PDFPage | undefined;
  const draw = (text: string, x: number, at: number, size = 10, color = ink) => {
    if (!page) throw new Error("No PDF page available.");
    let offset = 0;
    for (const part of pieces(text)) { if (!part.text) continue; page.drawText(part.text, { x: x + offset, y: at, size, font: part.font.pdf, color }); offset += part.font.pdf.widthOfTextAtSize(part.text, size); }
  };
  const tableHeader = () => {
    if (!page) throw new Error("No PDF page available.");
    page.drawRectangle({ x: margin, y: y - 22, width: widthPage - 2 * margin, height: 23, color: pale });
    draw("DATE", margin + 8, y - 15, 9, teal); draw("MORNING (mmol/L)", 153, y - 15, 9, teal); draw("EVENING (mmol/L)", 355, y - 15, 9, teal);
    y -= 29;
  };
  const addPage = (first: boolean) => {
    page = doc.addPage([widthPage, height]); pageList.push(page);
    page.drawRectangle({ x: 0, y: height - 9, width: widthPage, height: 9, color: teal });
    draw("Glucafy.", margin, height - 46, 19, teal);
    draw("GLUCOSE READING REPORT", widthPage - margin - 145, height - 43, 9, muted);
    y = height - 72;
    if (first) {
      draw("Your readings, clearly.", margin, y, 24); y -= 29;
      draw(`Generated: ${displayDate(Date.now())}`, margin, y, 10, muted); y -= 18;
      draw(`Period: ${filters.period === "all" ? "All periods" : periodLabel(filters.period)} | Dates: ${filters.from ? displayDate(filters.from) : "Any start"} - ${filters.to ? displayDate(filters.to) : "Any end"}`, margin, y, 10, muted); y -= 27;
      const stats = summary(readings, 1);
      draw(`${readings.length} ${readings.length === 1 ? "reading" : "readings"}  |  Average: ${stats.average !== undefined ? `${stats.average.toFixed(1)} mmol/L` : "No data"}`, margin, y, 12, teal); y -= 32;
    } else { y -= 8; }
    tableHeader();
  };
  addPage(true);
  const rows = groupReadings(readings);
  for (const day of rows) {
    const column = (entries: Reading[]) => entries.length ? entries.flatMap((entry, index) => [...(index ? [[]] : []), ...wrap(String(entry.value), 180), ...(entry.notes ? wrap(entry.notes, 180) : [])]) : [[{ text: "—", font: fonts[0] }]];
    const morning = column(day.morning);
    const evening = column(day.evening);
    const total = Math.max(morning.length, evening.length);
    let index = 0;
    while (index < total) {
      if (y - 22 < bottom) addPage(false);
      if (!page) throw new Error("No PDF page available.");
      const first = index === 0;
      if (first) draw(displayDate(day.date), margin + 8, y - 12);
      const maxLines = Math.floor((y - bottom) / 13);
      const take = Math.max(1, Math.min(total - index, maxLines));
      for (let i = 0; i < take; i++) {
        for (const [items, x, color] of [[morning, 153, teal], [evening, 355, rgb(.34, .29, .66)]] as const) {
          let offset = x;
          for (const part of items[index + i] ?? []) { if (!part.text) continue; page.drawText(part.text, { x: offset, y: y - 12 - i * 13, size: 10, font: part.font.pdf, color }); offset += part.font.pdf.widthOfTextAtSize(part.text, 10); }
        }
      }
      index += take; y -= Math.max(26, take * 13 + 12);
      if (index === total) { page.drawLine({ start: { x: margin, y: y + 3 }, end: { x: widthPage - margin, y: y + 3 }, thickness: .5, color: line }); }
    }
  }
  if (!rows.length) { draw("No readings match these filters.", margin + 8, y - 15, 11, muted); y -= 27; }
  for (const [index, current] of pageList.entries()) {
    page = current;
    page.drawLine({ start: { x: margin, y: 48 }, end: { x: widthPage - margin, y: 48 }, thickness: .6, color: line });
    draw("Recorded data only. Not medical advice.", margin, 33, 8, muted);
    draw(`${index + 1} / ${pageList.length}`, widthPage - margin - 30, 33, 8, muted);
    if (unsupported) draw("Unsupported symbols are shown as ?.", margin, 20, 7, muted);
  }
  return doc.save();
}
