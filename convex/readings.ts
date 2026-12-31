import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { docValidator } from "convex/server";
import schema from "./schema";

const period = v.union(v.literal("morning"), v.literal("evening"));
const reading = docValidator("glucoseReadings", schema.tables.glucoseReadings);
const fields = { value: v.number(), period, timestamp: v.number(), notes: v.optional(v.string()) };
const filters = { from: v.optional(v.number()), to: v.optional(v.number()), period: v.optional(period) };

async function owner(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthenticated");
  return identity.subject;
}
function validate(args: { value?: number; timestamp?: number; from?: number; to?: number }) {
  if (args.value !== undefined && (!Number.isFinite(args.value) || args.value <= 0)) throw new Error("Enter a glucose value greater than zero.");
  if (args.timestamp !== undefined && (!Number.isFinite(args.timestamp) || args.timestamp < 0)) throw new Error("Enter a valid date.");
  if (args.from !== undefined && args.to !== undefined && args.from > args.to) throw new Error("End date must be on or after start date.");
}
function scoped(ctx: QueryCtx, user: string, args: { from?: number; to?: number; period?: "morning" | "evening" }) {
  if (args.period) {
    const period = args.period;
    return ctx.db.query("glucoseReadings").withIndex("by_user_period_timestamp", (q) => {
      const query = q.eq("userId", user).eq("period", period);
      if (args.from !== undefined && args.to !== undefined) return query.gte("timestamp", args.from).lte("timestamp", args.to);
      if (args.from !== undefined) return query.gte("timestamp", args.from);
      if (args.to !== undefined) return query.lte("timestamp", args.to);
      return query;
    });
  }
  return ctx.db.query("glucoseReadings").withIndex("by_user_time", (q) => {
    const query = q.eq("userId", user);
    if (args.from !== undefined && args.to !== undefined) return query.gte("timestamp", args.from).lte("timestamp", args.to);
    if (args.from !== undefined) return query.gte("timestamp", args.from);
    if (args.to !== undefined) return query.lte("timestamp", args.to);
    return query;
  });
}
export const logReading = mutation({
  args: fields,
  returns: v.id("glucoseReadings"),
  handler: async (ctx, args) => {
    const userId = await owner(ctx);
    validate(args);
    return await ctx.db.insert("glucoseReadings", { userId, ...args, notes: args.notes?.trim() || undefined });
  },
});

export const getReadings = query({
  args: {},
  returns: v.array(reading),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    return await scoped(ctx, identity.subject, {}).order("desc").take(30);
  },
});

export const getReadingsInRange = query({
  args: { from: v.number(), to: v.number() },
  returns: v.object({ readings: v.array(reading), truncated: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await owner(ctx);
    validate(args);
    const results = [];
    let truncated = false;
    for await (const item of scoped(ctx, userId, args).order("desc")) {
      if (results.length >= 2000) { truncated = true; break; }
      results.push(item);
    }
    return { readings: results, truncated };
  },
});

export const listReadings = query({
  args: { ...filters, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(reading),
  handler: async (ctx, args) => {
    const userId = await owner(ctx);
    validate(args);
    const records = scoped(ctx, userId, args).order("desc");
    return await records.paginate(args.paginationOpts);
  },
});

export const exportReadings = query({
  args: { ...filters, cursor: v.optional(v.string()) },
  returns: v.object({ page: v.array(reading), next: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const userId = await owner(ctx);
    validate(args);
    const records = scoped(ctx, userId, args).order("desc");
    const page = await records.paginate({ numItems: 100, cursor: args.cursor ?? null });
    return { page: page.page, next: page.isDone ? null : page.continueCursor };
  },
});

export const updateReading = mutation({
  args: { id: v.id("glucoseReadings"), ...fields },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await owner(ctx);
    const old = await ctx.db.get("glucoseReadings", args.id);
    if (!old || old.userId !== userId) throw new Error("Reading not found.");
    validate(args);
    await ctx.db.patch("glucoseReadings", args.id, { value: args.value, period: args.period, timestamp: args.timestamp, notes: args.notes?.trim() || undefined });
    return null;
  },
});

export const deleteReading = mutation({
  args: { id: v.id("glucoseReadings") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await owner(ctx);
    const old = await ctx.db.get("glucoseReadings", args.id);
    if (!old || old.userId !== userId) throw new Error("Reading not found.");
    await ctx.db.delete("glucoseReadings", args.id);
    return null;
  },
});
