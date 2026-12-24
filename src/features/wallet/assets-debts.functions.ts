import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/features/auth/auth.server";
import { addDebtInstallment, addPortfolioInstrument, createAsset, createDebt, getAssetsDebtsSnapshot, payDebtInstallment, recordAssetOperation, recordAssetPrice, refreshPortfolioQuote, searchTsetmcInstruments } from "./assets-debts.server";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const getAssetsDebtsSnapshotFn = createServerFn({ method: "GET" }).handler(async () => { await requireUser(); return getAssetsDebtsSnapshot(); });
export const searchTsetmcInstrumentsFn = createServerFn({ method: "GET" }).inputValidator(z.object({ query: z.string().trim().min(2).max(80) })).handler(async ({ data }) => { await requireUser(); return searchTsetmcInstruments(data.query); });
export const addPortfolioInstrumentFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  type: z.enum(["stock","fund"]), name: z.string().trim().min(2).max(150), symbol: z.string().trim().min(1).max(50),
  insCode: z.string().max(80).default(""), fundMarket: z.enum(["listed","unlisted"]).or(z.literal("")).default(""),
  priceBasis: z.enum(["nav_issue","nav_redeem","nav_statistical"]).default("nav_redeem"),
})).handler(async ({ data }) => { await requireUser(); return addPortfolioInstrument(data); });
export const refreshPortfolioQuoteFn = createServerFn({ method: "POST" }).inputValidator(z.object({ assetId: z.string().uuid() })).handler(async ({ data }) => { await requireUser(); return refreshPortfolioQuote(data.assetId); });
export const createAssetFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  name: z.string().trim().min(2).max(150), symbol: z.string().max(50).default(""),
  type: z.enum(["gold","coin","crypto","fund","stock","currency","other"]), unit: z.string().trim().min(1).max(30), purity: z.string().default(""),
  coinKind: z.enum(["full","half","quarter","gram"]).or(z.literal("")).default(""),
  fundMarket: z.enum(["listed","unlisted"]).or(z.literal("")).default(""),
  priceBasis: z.enum(["nav_issue","nav_redeem","nav_statistical"]).or(z.literal("")).default("nav_redeem"),
})).handler(async ({data}) => { await requireUser(); return createAsset(data); });
export const recordAssetOperationFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  assetId: z.string().uuid(), type: z.enum(["buy","sell"]), quantity: z.string().regex(/^\d+(\.\d{1,8})?$/),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/), fee: z.string().regex(/^\d+(\.\d{1,2})?$/).default("0"),
  accountId: z.string().uuid(), transactionDate: date, description: z.string().max(500).default(""),
})).handler(async ({data}) => { const user = await requireUser(); return recordAssetOperation({ ...data, performedById: user.id }); });
export const recordAssetPriceFn = createServerFn({ method: "POST" }).inputValidator(z.object({ assetId: z.string().uuid(), price: z.string().regex(/^\d+(\.\d{1,2})?$/) })).handler(async ({data}) => { await requireUser(); return recordAssetPrice(data); });
export const createDebtFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  title: z.string().trim().min(2).max(150), type: z.enum(["payable","receivable"]), personName: z.string().max(150).default(""),
  totalAmount: z.string().regex(/^\d{1,15}$/), startDate: date, dueDate: z.string().default(""),
  description: z.string().max(500).default(""), firstInstallmentAmount: z.string().regex(/^\d{1,15}$/).default("0"), firstInstallmentDate: z.string().default(""),
})).handler(async ({data}) => { await requireUser(); return createDebt(data); });
export const addDebtInstallmentFn = createServerFn({ method: "POST" }).inputValidator(z.object({ debtId: z.string().uuid(), amount: z.string().regex(/^\d{1,15}$/), dueDate: date, description: z.string().max(500).default("") })).handler(async ({data}) => { await requireUser(); return addDebtInstallment(data); });
export const payDebtInstallmentFn = createServerFn({ method: "POST" }).inputValidator(z.object({ installmentId: z.string().uuid(), accountId: z.string().uuid(),  transactionDate: date })).handler(async ({data}) => { const user = await requireUser(); return payDebtInstallment({ ...data, performedById: user.id }); });
