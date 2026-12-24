import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/features/auth/auth.server";
import { isValidIranianCard, isValidIranianSheba } from "@/features/wallet/accounts/bank-directory";
import {
  addLedgerTransaction,
  addWalletAccount,
  archiveWalletAccount,
  updateWalletAccount,
  getWalletSnapshot,
  getWalletAccountIdentifiers,
} from "./ledger.server";

const accountFields = {
  name: z.string().trim().min(2).max(150),
  bankName: z.string().trim().max(100).default(""),
  isBrokerage: z.boolean().default(false),
  ownerMemberId: z.string().uuid().nullable(),
  cardNumber: z.string().max(32).default(""),
  iban: z.string().max(40).default(""),
  accountNumber: z.string().max(40).default(""),
  paymentPriority: z.number().int().min(1).max(99).default(1),
};
const accountSchema = z.object({
  ...accountFields,
  initialBalance: z.string().regex(/^\d{1,15}$/),
}).superRefine((value, context) => {
  if (!value.isBrokerage && !value.ownerMemberId) context.addIssue({ code: "custom", path: ["ownerMemberId"], message: "صاحب حساب را انتخاب کنید." });
  if (!value.isBrokerage && !value.bankName.trim()) context.addIssue({ code: "custom", path: ["bankName"], message: "نام بانک را وارد کنید." });
  if (value.cardNumber.trim() && !isValidIranianCard(value.cardNumber)) context.addIssue({ code: "custom", path: ["cardNumber"], message: "شماره کارت معتبر نیست." });
  if (value.iban.trim() && !isValidIranianSheba(value.iban)) context.addIssue({ code: "custom", path: ["iban"], message: "شماره شبا معتبر نیست." });
});

const transactionSchema = z.object({
  type: z.enum(["income", "expense", "transfer"]),
  amount: z.string().regex(/^\d{1,15}$/).refine((value) => Number(value) > 0, "مبلغ باید یک عدد صحیح و بیشتر از صفر باشد."),
  feeAmount: z.string().regex(/^\d{1,15}$/).default("0"),
  isBankTransfer: z.boolean().default(false),
  fromAccountId: z.string().nullable(),
  toAccountId: z.string().nullable(),
  description: z.string().trim().max(500).default(""),
  categoryId: z.string().uuid().nullable(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).superRefine((value, context) => {
  if (value.type !== "expense" && (value.isBankTransfer || Number(value.feeAmount) > 0)) context.addIssue({ code: "custom", path: ["feeAmount"], message: "کارمزد انتقال بانکی فقط برای هزینه قابل ثبت است." });
  if (!value.isBankTransfer && Number(value.feeAmount) > 0) context.addIssue({ code: "custom", path: ["feeAmount"], message: "برای ثبت کارمزد، گزینه انتقال بانکی را فعال کنید." });
  if (value.type === "income" && !value.toAccountId) context.addIssue({ code: "custom", path: ["toAccountId"], message: "حساب مقصد را انتخاب کنید." });
  if (value.type === "expense" && !value.fromAccountId) context.addIssue({ code: "custom", path: ["fromAccountId"], message: "حساب پرداخت را انتخاب کنید." });
  if (value.type === "transfer") {
    if (!value.fromAccountId || !value.toAccountId) context.addIssue({ code: "custom", message: "حساب مبدأ و مقصد را انتخاب کنید." });
    if (value.fromAccountId && value.fromAccountId === value.toAccountId) context.addIssue({ code: "custom", message: "حساب مبدأ و مقصد باید متفاوت باشند." });
  }
});

export const getWalletSnapshotFn = createServerFn({ method: "GET" }).handler(async () => { const user = await requireUser(); return getWalletSnapshot(user.id); });

export const createWalletAccountFn = createServerFn({ method: "POST" })
  .inputValidator(accountSchema)
  .handler(async ({ data }) => { await requireUser(); return addWalletAccount(data); });

export const updateWalletAccountFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), ...accountFields }).superRefine((value, context) => {
    if (!value.isBrokerage && !value.ownerMemberId) context.addIssue({ code: "custom", path: ["ownerMemberId"], message: "صاحب حساب را انتخاب کنید." });
    if (!value.isBrokerage && !value.bankName.trim()) context.addIssue({ code: "custom", path: ["bankName"], message: "نام بانک را وارد کنید." });
    if (value.cardNumber.trim() && !isValidIranianCard(value.cardNumber)) context.addIssue({ code: "custom", path: ["cardNumber"], message: "شماره کارت معتبر نیست." });
    if (value.iban.trim() && !isValidIranianSheba(value.iban)) context.addIssue({ code: "custom", path: ["iban"], message: "شماره شبا معتبر نیست." });
  }))
  .handler(async ({ data }) => { await requireUser(); return updateWalletAccount(data.id, data); });

export const archiveWalletAccountFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => { await requireUser(); return archiveWalletAccount(data.id); });

export const createLedgerTransactionFn = createServerFn({ method: "POST" })
  .inputValidator(transactionSchema)
  .handler(async ({ data }) => { const user = await requireUser(); return addLedgerTransaction({ ...data, performedById: user.id }); });

export const getWalletAccountIdentifiersFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => { await requireUser(); return getWalletAccountIdentifiers(data.id); });

