import { describe, expect, it } from "vitest";
import { chartData, csvEscape, dateRange, dayList, groupReadings, localDate, makeCsv, summary, type Reading } from "./readings";

const reading = (id: string, value: number, period: Reading["period"], timestamp: number): Reading => ({ _id: id, value, period, timestamp });
const timestamp = (date: string) => new Date(`${date}T12:00:00`).getTime();

describe("reading helpers", () => {
  it("uses inclusive local days and includes leap days", () => {
    const range = dateRange(3, new Date("2024-03-01T12:00:00"));
    expect(dayList(range.from, range.to)).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"]);
    expect(localDate(new Date("2024-03-01T12:00:00"))).toBe("2024-03-01");
  });
  it("counts distinct slots but averages all values and keeps latest reading", () => {
    const data = [reading("a", 4, "morning", timestamp("2024-03-01")), reading("b", 6, "morning", timestamp("2024-03-01")), reading("c", 8, "evening", timestamp("2024-02-29"))];
    expect(summary(data, 2)).toMatchObject({ average: 6, consistency: 50, latest: { _id: "b" } });
    expect(summary([], 2)).toMatchObject({ average: undefined, consistency: 0, latest: undefined });
  });
  it("keeps missing chart days and deterministically selects the latest same-slot value", () => {
    const data = [reading("a", 4, "morning", timestamp("2024-03-01")), reading("b", 6, "morning", timestamp("2024-03-01") + 1)];
    expect(chartData(data, timestamp("2024-02-29"), timestamp("2024-03-01"))).toEqual([{ date: "2024-02-29" }, { date: "2024-03-01", morning: 6 }]);
  });
  it("escapes CSV data and spreadsheet formulas", () => {
    expect(csvEscape('hello "world"')).toBe('"hello ""world"""');
    expect(csvEscape("=1+1")).toBe('"\'=1+1"');
    expect(makeCsv([reading("a", 5, "evening", timestamp("2024-03-01"))])).toContain('"2024-03-01","","","5",""');
  });
  it("groups morning and evening on one date and preserves duplicate readings", () => {
    const data = [reading("a", 5, "morning", timestamp("2024-03-01")), reading("b", 7, "evening", timestamp("2024-03-01")), reading("c", 6, "morning", timestamp("2024-03-01"))];
    expect(groupReadings(data)[0]).toMatchObject({ date: "2024-03-01", morning: [{ _id: "c" }, { _id: "a" }], evening: [{ _id: "b" }] });
    expect(makeCsv(data)).toContain('"2024-03-01","6\n5","\n","7",""');
  });
});
