import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  addLedgerTransaction,
  addWalletAccount,
  archiveWalletAccount,
  updateWalletAccount,
  getWalletSnapshot,
} from "./ledger.server";

const accountSchema = z.object({
  name: z.string().trim().min(2).max(150),
  bankName: z.string().max(100).default(""),
  accountType: z.enum(["bank", "cash", "wallet", "other"]),
  initialBalance: z.string().regex(/^\d{1,18}(\.\d{1,2})?$/),
});

const transactionSchema = z.object({
  type: z.enum(["income", "expense", "transfer"]),
  amount: z.string().regex(/^\d{1,18}(\.\d{1,2})?$/).refine((value) => Number(value) > 0, "مبلغ باید بیشتر از صفر باشد."),
  fromAccountId: z.string().nullable(),
  toAccountId: z.string().nullable(),
  description: z.string().trim().max(500).default(""),
  category: z.string().trim().max(100).default(""),
  performedBy: z.string().trim().min(2, "نام ثبت‌کننده را وارد کنید.").max(100),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).superRefine((value, context) => {
  if (value.type === "income" && !value.toAccountId) context.addIssue({ code: "custom", path: ["toAccountId"], message: "حساب مقصد را انتخاب کنید." });
  if (value.type === "expense" && !value.fromAccountId) context.addIssue({ code: "custom", path: ["fromAccountId"], message: "حساب پرداخت را انتخاب کنید." });
  if (value.type === "transfer") {
    if (!value.fromAccountId || !value.toAccountId) context.addIssue({ code: "custom", message: "حساب مبدأ و مقصد را انتخاب کنید." });
    if (value.fromAccountId && value.fromAccountId === value.toAccountId) context.addIssue({ code: "custom", message: "حساب مبدأ و مقصد باید متفاوت باشند." });
  }
});

export const getWalletSnapshotFn = createServerFn({ method: "GET" }).handler(async () => getWalletSnapshot());

export const createWalletAccountFn = createServerFn({ method: "POST" })
  .inputValidator(accountSchema)
  .handler(async ({ data }) => addWalletAccount(data));

export const updateWalletAccountFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(150),
    bankName: z.string().max(100).default(""),
    accountType: z.enum(["bank", "cash", "wallet", "other"]),
  }))
  .handler(async ({ data }) => updateWalletAccount(data.id, data));

export const archiveWalletAccountFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => archiveWalletAccount(data.id));

export const createLedgerTransactionFn = createServerFn({ method: "POST" })
  .inputValidator(transactionSchema)
  .handler(async ({ data }) => addLedgerTransaction(data));
