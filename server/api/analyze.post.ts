import { z } from "zod";
import { PROPERTIES } from "../../shared/data";
import { analyzeMessage, describeError } from "../utils/assistant";
import { BUDGET_MESSAGE, overBudget, recordSpend } from "../utils/budget";

const Body = z.object({
  propertyId: z.string(),
  text: z.string().trim().min(1).max(2000),
  guest: z.string().max(80).optional(),
  stay: z.string().max(80).optional(),
});

/** Simple in-memory limit: enough for a public demo on one server instance. */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 30;
const hits = new Map<string, number[]>();

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (recent.length > MAX_REQUESTS) {
    throw createError({ statusCode: 429, statusMessage: "Too many requests. Try again in a few minutes." });
  }

  if (overBudget()) throw createError({ statusCode: 503, statusMessage: BUDGET_MESSAGE });

  const parsed = Body.safeParse(await readBody(event).catch(() => null));
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: "Invalid request." });

  const property = PROPERTIES.find((p) => p.id === parsed.data.propertyId);
  if (!property) throw createError({ statusCode: 404, statusMessage: "Unknown property." });

  try {
    const result = await analyzeMessage(property, parsed.data.text, undefined, { guest: parsed.data.guest, stay: parsed.data.stay });
    recordSpend(result.usage.costUsd);
    return result;
  } catch (err) {
    const { status, message } = describeError(err);
    throw createError({ statusCode: status, statusMessage: message });
  }
});
