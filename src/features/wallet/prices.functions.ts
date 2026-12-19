import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/features/auth/auth.server";
import { createPriceSource, fetchPriceSource, listPriceSources, setPriceSourceActive, deletePriceSource } from "./prices.server";

const sourceId = z.string().uuid();
export const listPriceSourcesFn = createServerFn({ method: "GET" }).handler(async () => { await requireUser(); return listPriceSources(); });
export const createPriceSourceFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  assetId: z.string().uuid(), name: z.string().trim().min(2).max(150),
  url: z.string().url().max(500).or(z.literal("")).default(""), jsonPath: z.string().trim().max(255).default("price"),
  provider: z.enum(["custom","tabloo","tsetmc"]), externalSymbol: z.string().trim().min(1).max(100),
})).handler(async ({ data }) => { await requireUser(); return createPriceSource(data); });
export const fetchPriceSourceFn = createServerFn({ method: "POST" }).inputValidator(z.object({ id: sourceId })).handler(async ({ data }) => { await requireUser(); return fetchPriceSource(data.id); });
export const setPriceSourceActiveFn = createServerFn({ method: "POST" }).inputValidator(z.object({ id: sourceId, isActive: z.boolean() })).handler(async ({ data }) => { await requireUser(); return setPriceSourceActive(data); });

export const deletePriceSourceFn = createServerFn({ method: "POST" }).inputValidator(z.object({ id: sourceId })).handler(async ({ data }) => { await requireUser(); return deletePriceSource(data.id); });
