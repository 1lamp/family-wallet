import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createPriceSource, fetchPriceSource, listPriceSources, setPriceSourceActive } from "./prices.server";

const sourceId = z.string().uuid();
export const listPriceSourcesFn = createServerFn({ method: "GET" }).handler(async () => listPriceSources());
export const createPriceSourceFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  assetId: z.string().uuid(), name: z.string().trim().min(2).max(150),
  url: z.string().url().max(500), jsonPath: z.string().trim().min(1).max(255),
})).handler(async ({ data }) => createPriceSource(data));
export const fetchPriceSourceFn = createServerFn({ method: "POST" }).inputValidator(z.object({ id: sourceId })).handler(async ({ data }) => fetchPriceSource(data.id));
export const setPriceSourceActiveFn = createServerFn({ method: "POST" }).inputValidator(z.object({ id: sourceId, isActive: z.boolean() })).handler(async ({ data }) => setPriceSourceActive(data));
