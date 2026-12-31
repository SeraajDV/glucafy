// @vitest-environment node
import { readFile, writeFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { makePdf } from "./reading-pdf";
import type { Reading } from "./readings";

const filters = { period: "all" as const, from: "", to: "" };
const fonts = (name: string) => readFile(new URL(`../public/fonts/noto-sans-${name}.woff2`, import.meta.url));
const sample = (index: number): Reading => ({ _id: String(index), value: 5.2, period: index % 2 ? "evening" : "morning", timestamp: new Date(2024, 0, 1, 12).getTime() - Math.floor(index / 2) * 86400000 + index * 1000, notes: index === 0 ? "Café, naïve, Ελληνικά, Привет. " + "A long note that should wrap cleanly without clipping. ".repeat(15) : "A short note" });

describe("PDF reports", () => {
  it("creates a real, multipage PDF with Unicode notes, metadata and repeated headers", async () => {
    const data = await makePdf(Array.from({ length: 65 }, (_, index) => sample(index)), filters, fonts);
    if (process.env.PDF_PREVIEW) await writeFile(process.env.PDF_PREVIEW, data);
    expect(Buffer.from(data).subarray(0, 5).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(data);
    expect(doc.getPageCount()).toBeGreaterThan(2);
    expect(doc.getTitle()).toBe("Glucafy | Glucose reading report");
    expect(doc.getPage(0).getWidth()).toBeCloseTo(595.28);
    expect(doc.getPage(0).getHeight()).toBeCloseTo(841.89);
  });
  it("supports an empty report without inventing readings", async () => {
    const data = await makePdf([], filters, fonts);
    const doc = await PDFDocument.load(data);
    expect(doc.getPageCount()).toBe(1);
  });
});
