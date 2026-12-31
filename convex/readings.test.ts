/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const user = (subject: string) => ({ subject, tokenIdentifier: `https://example.com|${subject}` });
const input = { value: 5.6, period: "morning" as const, timestamp: 1000 };

describe("reading ownership and filters", () => {
  it("isolates users and filters dates and period", async () => {
    const t = convexTest(schema, modules);
    const a = t.withIdentity(user("a"));
    const b = t.withIdentity(user("b"));
    await a.mutation(api.readings.logReading, input);
    await a.mutation(api.readings.logReading, { ...input, period: "evening", timestamp: 2000 });
    await b.mutation(api.readings.logReading, input);
    const result = await a.query(api.readings.listReadings, { period: "morning", from: 1000, to: 1000, paginationOpts: { cursor: null, numItems: 10 } });
    expect(result.page).toHaveLength(1);
    expect(result.page[0].userId).toBe("a");
    expect((await b.query(api.readings.getReadingsInRange, { from: 0, to: 3000 })).readings).toHaveLength(1);
  });
  it("checks ownership on edit and delete", async () => {
    const t = convexTest(schema, modules);
    const a = t.withIdentity(user("a"));
    const b = t.withIdentity(user("b"));
    const id = await a.mutation(api.readings.logReading, input);
    await expect(b.mutation(api.readings.updateReading, { id, ...input, value: 8 })).rejects.toThrow("Reading not found");
    await expect(b.mutation(api.readings.deleteReading, { id })).rejects.toThrow("Reading not found");
    await a.mutation(api.readings.updateReading, { id, ...input, value: 8 });
    expect((await a.query(api.readings.getReadings, {}))[0].value).toBe(8);
    await a.mutation(api.readings.deleteReading, { id });
    expect(await a.query(api.readings.getReadings, {})).toEqual([]);
  });
});
