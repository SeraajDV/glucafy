import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// The schema is entirely optional.
// You can delete this file (schema.ts) and the
// app will continue to work.
// The schema provides more precise TypeScript types.
export default defineSchema({
  glucoseReadings: defineTable({
    userId: v.string(), // Links to authenticated user (via Clerk/Convex Auth)
    value: v.number(),  // mg/dL or mmol/L
    period: v.union(v.literal("morning"), v.literal("evening")),
    notes: v.optional(v.string()),
    timestamp: v.number(), // Date.now()
  }).index("by_user_time", ["userId", "timestamp"])
    .index("by_user_period_timestamp", ["userId", "period", "timestamp"]),
});
