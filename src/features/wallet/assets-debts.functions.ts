import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/features/auth/auth.server";
import { addDebtInstallment, createAsset, createDebt, getAssetsDebtsSnapshot, getPortfolioTradeSettings, payDebtInstallment, recordAssetOperation, recordAssetPrice, recordPortfolioTrade, refreshPortfolioQuote, savePortfolioTradeSettings, searchTsetmcInstruments } from "./assets-debts.server";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const getAssetsDebtsSnapshotFn = createServerFn({ method: "GET" }).handler(async () => { await requireUser(); return getAssetsDebtsSnapshot(); });
export const searchTsetmcInstrumentsFn = createServerFn({ method: "GET" }).inputValidator(z.object({ query: z.string().trim().min(2).max(80) })).handler(async ({ data }) => { await requireUser(); return searchTsetmcInstruments(data.query); });
export const refreshPortfolioQuoteFn = createServerFn({ method: "POST" }).inputValidator(z.object({ assetId: z.string().uuid() })).handler(async ({ data }) => { await requireUser(); return refreshPortfolioQuote(data.assetId); });

const commissionSettingsSchema = z.object({
  stockRoundTripFeeRate: z.string().regex(/^\d{1,3}(\.\d{1,6})?$/),
  fundEquityRoundTripFeeRate: z.string().regex(/^\d{1,3}(\.\d{1,6})?$/),
  fundMixedRoundTripFeeRate: z.string().regex(/^\d{1,3}(\.\d{1,6})?$/),
  fundGoldRoundTripFeeRate: z.string().regex(/^\d{1,3}(\.\d{1,6})?$/),
  fundFixedIncomeRoundTripFeeRate: z.string().regex(/^\d{1,3}(\.\d{1,6})?$/),
});
export const getPortfolioTradeSettingsFn = createServerFn({ method: "GET" }).handler(async () => { await requireUser(); return getPortfolioTradeSettings(); });
export const savePortfolioTradeSettingsFn = createServerFn({ method: "POST" }).inputValidator(commissionSettingsSchema).handler(async ({ data }) => {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("فقط مدیر خانواده می‌تواند نرخ کارمزد را تغییر دهد.");
  return savePortfolioTradeSettings(data);
});
export const recordPortfolioTradeFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  type: z.enum(["stock","fund"]), side: z.enum(["buy","sell"]), assetId: z.string().uuid().or(z.literal("")),
  name: z.string().max(150).default(""), symbol: z.string().max(50).default(""), insCode: z.string().max(80).default(""),
  fundMarket: z.enum(["listed","unlisted"]).or(z.literal("")).default(""),
  fundCategory: z.enum(["equity","mixed","gold_commodity","fixed_income"]).or(z.literal("")).default(""),
  priceBasis: z.enum(["nav_issue","nav_redeem","nav_statistical"]).default("nav_redeem"),
  quantity: z.string().regex(/^\d+(\.\d{1,8})?$/), unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  accountId: z.string().uuid().or(z.literal("")).default(""), isOpening: z.boolean().default(false), openingFee: z.string().regex(/^\d+(\.\d{1,2})?$/).default("0"),
  transactionDate: date, description: z.string().max(500).default(""),
})).handler(async ({ data }) => { const user = await requireUser(); return recordPortfolioTrade({ ...data, performedById: user.id }); });

export const createAssetFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  name: z.string().trim().min(2).max(150), symbol: z.string().max(50).default(""), externalSymbol: z.string().max(100).default(""),
  type: z.enum(["gold","coin","crypto","fund","stock","currency","other"]), unit: z.string().trim().min(1).max(30), purity: z.string().default(""),
  coinKind: z.enum(["full","half","quarter","gram","emami","bahar"]).or(z.literal("")).default(""),
  fundMarket: z.enum(["listed","unlisted"]).or(z.literal("")).default(""),
  priceBasis: z.enum(["nav_issue","nav_redeem","nav_statistical"]).or(z.literal("")).default("nav_redeem"),
}).superRefine((data, ctx) => { if (data.type === "gold" && (!data.purity.trim() || !Number.isFinite(Number(data.purity)) || ![18, 24].includes(Number(data.purity)))) ctx.addIssue({ code: "custom", path: ["purity"], message: "عیار طلا فقط می‌تواند ۱۸ یا ۲۴ باشد." }); })).handler(async ({data}) => { await requireUser(); return createAsset(data); });
export const recordAssetOperationFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  assetId: z.string().uuid(), type: z.enum(["buy","sell"]), quantity: z.string().regex(/^\d+(\.\d{1,8})?$/),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/), fee: z.string().regex(/^\d+(\.\d{1,2})?$/).default("0"),
  accountId: z.string().uuid().or(z.literal("")).optional(), isOpening: z.boolean().default(false), transactionDate: date, description: z.string().max(500).default(""),
})).handler(async ({data}) => { const user = await requireUser(); return recordAssetOperation({ ...data, performedById: user.id }); });
export const recordAssetPriceFn = createServerFn({ method: "POST" }).inputValidator(z.object({ assetId: z.string().uuid(), price: z.string().regex(/^\d+(\.\d{1,2})?$/) })).handler(async ({data}) => { await requireUser(); return recordAssetPrice(data); });
export const createDebtFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  title: z.string().trim().min(2).max(150), type: z.enum(["payable","receivable"]), personName: z.string().max(150).default(""),
  totalAmount: z.string().regex(/^\d{1,15}$/), dueDate: date,
  description: z.string().max(500).default(""),
})).handler(async ({data}) => { await requireUser(); return createDebt(data); });
export const addDebtInstallmentFn = createServerFn({ method: "POST" }).inputValidator(z.object({ debtId: z.string().uuid(), amount: z.string().regex(/^\d{1,15}$/), dueDate: date, description: z.string().max(500).default("") })).handler(async ({data}) => { await requireUser(); return addDebtInstallment(data); });
export const payDebtInstallmentFn = createServerFn({ method: "POST" }).inputValidator(z.object({ installmentId: z.string().uuid(), accountId: z.string().uuid(),  transactionDate: date })).handler(async ({data}) => { const user = await requireUser(); return payDebtInstallment({ ...data, performedById: user.id }); });
