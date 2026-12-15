import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/features/auth/auth.server";
import { getFinancialReports, searchAdvancedTransactions } from "./reports.server";

const reportSchema=z.object({
  mode:z.enum(["month","year"]),
  year:z.number().int().min(2000).max(2200),
  month:z.number().int().min(1).max(12),
});
const searchSchema=z.object({
  query:z.string().max(150).default(""),
  type:z.enum(["all","income","expense","transfer","adjustment","asset_buy","asset_sell"]).default("all"),
  accountId:z.string().uuid().optional(),
  categoryId:z.string().uuid().optional(),
  fromDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  toDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page:z.number().int().min(1).default(1),
  pageSize:z.number().int().min(10).max(50).default(25),
}).refine(value=>!value.fromDate||!value.toDate||value.fromDate<=value.toDate,{message:"بازه تاریخ معتبر نیست."});

export const getFinancialReportsFn=createServerFn({method:"GET"})
  .inputValidator(reportSchema)
  .handler(async({data})=>{await requireUser();return getFinancialReports(data);});

export const searchAdvancedTransactionsFn=createServerFn({method:"GET"})
  .inputValidator(searchSchema)
  .handler(async({data})=>{await requireUser();return searchAdvancedTransactions(data);});
