import { and, desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "@/lib/db";
import { decryptAccountIdentifier, encryptAccountIdentifier } from "@/features/wallet/accounts/secure-account-data.server";
import { normalizeDigits } from "@/features/wallet/accounts/bank-directory";
import {
  accounts,
  categories,
  familyMembers,
  transactions,
} from "@/lib/db/schema";

// MySQL DATE columns may be returned as either strings or JavaScript Date objects.
function dateKey(value: Date | string | null | undefined): string {
  if (value == null || value === "") return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  const raw = String(value);
  const dateOnly = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateOnly) return dateOnly[1] ?? "";
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

export type WalletSnapshot = Awaited<ReturnType<typeof getWalletSnapshot>>;

const DEFAULT_CASH_ACCOUNT_ID = "00000000-0000-4000-8000-000000000001";

async function ensureDefaultCashAccount() {
  const [existing] = await db.select({ id: accounts.id }).from(accounts)
    .where(eq(accounts.id, DEFAULT_CASH_ACCOUNT_ID)).limit(1);
  if (existing) {
    await db.update(accounts).set({ name: "کیف پول نقدی", accountType: "cash", isBrokerage: false, isActive: true })
      .where(eq(accounts.id, DEFAULT_CASH_ACCOUNT_ID));
    return;
  }
  const [named] = await db.select({ id: accounts.id }).from(accounts)
    .where(eq(accounts.name, "کیف پول نقدی")).limit(1);
  if (named) {
    await db.update(accounts).set({ name: "کیف پول نقدی", accountType: "cash", isBrokerage: false, isActive: true })
      .where(eq(accounts.id, named.id));
    return;
  }
  await db.insert(accounts).values({
    id: DEFAULT_CASH_ACCOUNT_ID, name: "کیف پول نقدی", accountType: "cash",
    isBrokerage: false, initialBalance: "0", paymentPriority: 9999, isActive: true,
  });
}

export async function getWalletSnapshot(currentMemberId?: string) {
  await ensureDefaultCashAccount();
  const fromAccount = alias(accounts, "from_account");
  const toAccount = alias(accounts, "to_account");

  const [accountRows, ledgerRows, recentRows, memberRows] = await Promise.all([
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        bankName: accounts.bankName,
        ownerMemberId: accounts.ownerMemberId,
        cardLast4: accounts.cardLast4,
        ibanLast4: accounts.ibanLast4,
        accountNumberLast4: accounts.accountNumberLast4,
        paymentPriority: accounts.paymentPriority,
        accountType: accounts.accountType,
        isBrokerage: accounts.isBrokerage,
        initialBalance: accounts.initialBalance,
      })
      .from(accounts)
      .where(eq(accounts.isActive, true))
      .orderBy(desc(accounts.createdAt)),
    db.select({
      type: transactions.type,
      amount: transactions.amount,
      fromAccountId: transactions.fromAccountId,
      toAccountId: transactions.toAccountId,
      transactionDate: transactions.transactionDate,
    }).from(transactions),
    db
      .select({
        id: transactions.id,
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
        transactionDate: transactions.transactionDate,
        fromAccountId: transactions.fromAccountId,
        toAccountId: transactions.toAccountId,
        fromAccountName: fromAccount.name,
        toAccountName: toAccount.name,
        actor: familyMembers.name,
        category: categories.name,
      })
      .from(transactions)
      .leftJoin(fromAccount, eq(transactions.fromAccountId, fromAccount.id))
      .leftJoin(toAccount, eq(transactions.toAccountId, toAccount.id))
      .leftJoin(familyMembers, eq(transactions.performedById, familyMembers.id))
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt)),
    db.select({ id: familyMembers.id, name: familyMembers.name }).from(familyMembers).where(eq(familyMembers.isActive, true)).orderBy(familyMembers.createdAt),
  ]);

  accountRows.sort((a, b) => {
    if (a.accountType === "cash" && b.accountType !== "cash") return 1;
    if (b.accountType === "cash" && a.accountType !== "cash") return -1;
    const aMine = a.ownerMemberId === currentMemberId ? 0 : 1;
    const bMine = b.ownerMemberId === currentMemberId ? 0 : 1;
    return aMine - bMine || a.paymentPriority - b.paymentPriority || a.name.localeCompare(b.name, "fa");
  });
  const balances = new Map<string, number>(accountRows.map((account) => [account.id, Number(account.initialBalance)] as const));
  for (const row of ledgerRows) {
    const amount = Number(row.amount);
    if (row.type === "income" && row.toAccountId) {
      balances.set(row.toAccountId, (balances.get(row.toAccountId) ?? 0) + amount);
    } else if (row.type === "expense" && row.fromAccountId) {
      balances.set(row.fromAccountId, (balances.get(row.fromAccountId) ?? 0) - amount);
    } else if (row.type === "transfer") {
      if (row.fromAccountId) balances.set(row.fromAccountId, (balances.get(row.fromAccountId) ?? 0) - amount);
      if (row.toAccountId) balances.set(row.toAccountId, (balances.get(row.toAccountId) ?? 0) + amount);
    } else if ((row.type === "asset_buy" || row.type === "adjustment") && row.fromAccountId) {
      balances.set(row.fromAccountId, (balances.get(row.fromAccountId) ?? 0) - amount);
    } else if ((row.type === "asset_sell" || row.type === "adjustment") && row.toAccountId) {
      balances.set(row.toAccountId, (balances.get(row.toAccountId) ?? 0) + amount);
    }
  }

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
  const monthRows = ledgerRows.filter((row) => {
    const key = dateKey(row.transactionDate);
    return key >= monthStart && key <= todayKey;
  });
  const trendBuckets = new Map<string, { month: string; income: number; expense: number }>();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    trendBuckets.set(key, {
      month: new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "short" }).format(new Date(date.getFullYear(), date.getMonth(), 15)),
      income: 0,
      expense: 0,
    });
  }
  for (const row of ledgerRows) {
    const key = dateKey(row.transactionDate).slice(0, 7);
    const bucket = trendBuckets.get(key);
    if (!bucket) continue;
    if (row.type === "income") bucket.income += Number(row.amount);
    if (row.type === "expense") bucket.expense += Number(row.amount);
  }
  const monthlyIncome = monthRows.reduce((sum, row) => sum + (row.type === "income" ? Number(row.amount) : 0), 0);
  const monthlyExpense = monthRows.reduce((sum, row) => sum + (row.type === "expense" ? Number(row.amount) : 0), 0);

  const mappedAccounts = accountRows.map((account) => ({
    ...account,
    ownerName: memberRows.find((member) => member.id === account.ownerMemberId)?.name ?? null,
    initialBalance: String(account.initialBalance),
    balance: balances.get(account.id) ?? 0,
  }));

  return {
    accounts: mappedAccounts,
    members: memberRows,
    transactions: recentRows.map((row) => ({
      ...row,
      amount: String(row.amount),
      transactionDate: dateKey(row.transactionDate),
    })),
    trend: [...trendBuckets.values()],
    totals: {
      balance: mappedAccounts.reduce((sum, account) => sum + account.balance, 0),
      income: monthlyIncome,
      expense: monthlyExpense,
      netFlow: monthlyIncome - monthlyExpense,
    },
  };
}

export async function addWalletAccount(input: {
  name: string;
  bankName: string;
  isBrokerage: boolean;
  initialBalance: string;
  ownerMemberId: string | null;
  cardNumber: string;
  iban: string;
  accountNumber: string;
  paymentPriority: number;
}) {
  const id = crypto.randomUUID();
  const owner = input.ownerMemberId ? (await db.select({ name: familyMembers.name }).from(familyMembers).where(and(eq(familyMembers.id, input.ownerMemberId), eq(familyMembers.isActive, true))).limit(1))[0] : null;
  if (!input.isBrokerage && !input.ownerMemberId) throw new Error("صاحب حساب را انتخاب کنید.");
  if (input.ownerMemberId && !owner) throw new Error("صاحب حساب انتخاب‌شده معتبر یا فعال نیست.");
  if (!input.isBrokerage && !input.bankName.trim()) throw new Error("نام بانک را وارد کنید.");
  await db.insert(accounts).values({
    id,
    name: input.name.trim(),
    bankName: input.bankName.trim() || null,
    ownerMemberId: input.ownerMemberId,
    cardNumberEncrypted: encryptAccountIdentifier(input.cardNumber),
    ibanEncrypted: encryptAccountIdentifier(input.iban),
    accountNumberEncrypted: encryptAccountIdentifier(input.accountNumber),
    cardLast4: normalizeDigits(input.cardNumber).replace(/\D/g, "").slice(-4) || null,
    ibanLast4: normalizeDigits(input.iban).replace(/\s/g, "").slice(-4) || null,
    accountNumberLast4: normalizeDigits(input.accountNumber).replace(/\D/g, "").slice(-4) || null,
    paymentPriority: input.paymentPriority,
    accountType: "bank",
    isBrokerage: input.isBrokerage,
    initialBalance: input.initialBalance,
    isActive: true,
  });
  return { id };
}

export async function updateWalletAccount(id: string, input: {
  name: string;
  bankName: string;
  isBrokerage: boolean;
  ownerMemberId: string | null;
  cardNumber: string;
  iban: string;
  accountNumber: string;
  paymentPriority: number;
}) {
  const owner = input.ownerMemberId ? (await db.select({ name: familyMembers.name }).from(familyMembers).where(and(eq(familyMembers.id, input.ownerMemberId), eq(familyMembers.isActive, true))).limit(1))[0] : null;
  if (!input.isBrokerage && !input.ownerMemberId) throw new Error("صاحب حساب را انتخاب کنید.");
  if (input.ownerMemberId && !owner) throw new Error("صاحب حساب انتخاب‌شده معتبر یا فعال نیست.");
  if (!input.isBrokerage && !input.bankName.trim()) throw new Error("نام بانک را وارد کنید.");
  await db.update(accounts).set({
    name: input.name.trim(),
    bankName: input.bankName.trim() || null,
    ownerMemberId: input.ownerMemberId,
    ...(input.cardNumber.trim() ? { cardNumberEncrypted: encryptAccountIdentifier(input.cardNumber), cardLast4: normalizeDigits(input.cardNumber).replace(/\D/g, "").slice(-4) } : {}),
    ...(input.iban.trim() ? { ibanEncrypted: encryptAccountIdentifier(input.iban), ibanLast4: normalizeDigits(input.iban).replace(/\s/g, "").slice(-4) } : {}),
    ...(input.accountNumber.trim() ? { accountNumberEncrypted: encryptAccountIdentifier(input.accountNumber), accountNumberLast4: normalizeDigits(input.accountNumber).replace(/\D/g, "").slice(-4) } : {}),
    paymentPriority: input.paymentPriority,
    accountType: "bank",
    isBrokerage: input.isBrokerage,
  }).where(and(eq(accounts.id, id), eq(accounts.isActive, true), eq(accounts.accountType, "bank")));
  return { success: true };
}

export async function archiveWalletAccount(id: string) {
  const [account] = await db.select({ initialBalance: accounts.initialBalance, accountType: accounts.accountType, name: accounts.name })
    .from(accounts).where(eq(accounts.id, id)).limit(1);
  if (!account) throw new Error("حساب پیدا نشد.");
  if (account.accountType === "cash" && account.name === "کیف پول نقدی") throw new Error("کیف پول نقدی پیش‌فرض قابل غیرفعال‌سازی نیست.");
  const rows = await db.select({
    type: transactions.type,
    amount: transactions.amount,
    fromAccountId: transactions.fromAccountId,
    toAccountId: transactions.toAccountId,
  }).from(transactions).where(or(eq(transactions.fromAccountId, id), eq(transactions.toAccountId, id)));
  let balance = Number(account.initialBalance);
  for (const row of rows) {
    const amount = Number(row.amount);
    if ((row.type === "income" || row.type === "transfer" || row.type === "asset_sell" || row.type === "adjustment") && row.toAccountId === id) balance += amount;
    if ((row.type === "expense" || row.type === "transfer" || row.type === "asset_buy" || row.type === "adjustment") && row.fromAccountId === id) balance -= amount;
  }
  if (Math.abs(balance) > 0.001) throw new Error("برای حفظ صحت موجودی، ابتدا مانده این حساب را با انتقال به حساب دیگری صفر کن.");
  await db.update(accounts).set({ isActive: false }).where(eq(accounts.id, id));
  return { success: true };
}

export async function addLedgerTransaction(input: {
  type: "income" | "expense" | "transfer";
  amount: string;
  feeAmount: string;
  isBankTransfer: boolean;
  fromAccountId: string | null;
  toAccountId: string | null;
  description: string;
  categoryId: string | null;
  performedById: string;
  transactionDate: string;
}) {
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const accountIds = [input.fromAccountId, input.toAccountId].filter((value): value is string => Boolean(value));
    const validAccounts = accountIds.length
      ? await tx.select({ id: accounts.id, accountType: accounts.accountType }).from(accounts).where(and(eq(accounts.isActive, true)))
      : [];
    const validIds = new Set(validAccounts.map((account) => account.id));
    if (accountIds.some((accountId) => !validIds.has(accountId))) {
      throw new Error("یکی از حساب‌های انتخاب‌شده فعال یا معتبر نیست.");
    }

    const performedById = input.performedById;
    let categoryId: string | null = null;
    if (input.categoryId && input.type !== "transfer") {
      const [category] = await tx.select({ id: categories.id }).from(categories)
        .where(and(eq(categories.id, input.categoryId), eq(categories.type, input.type), eq(categories.isActive, true))).limit(1);
      if (!category) throw new Error("دسته‌بندی انتخاب‌شده فعال یا معتبر نیست.");
      categoryId = category.id;
    }

    await tx.insert(transactions).values({
      id,
      type: input.type,
      amount: input.amount,
      fromAccountId: input.type === "expense" || input.type === "transfer" ? input.fromAccountId : null,
      toAccountId: input.type === "income" || input.type === "transfer" ? input.toAccountId : null,
      categoryId,
      performedById,
      description: input.description.trim() || null,
      transactionDate: new Date(`${input.transactionDate}T00:00:00.000Z`),
    });
    if (input.type === "expense" && input.isBankTransfer && Number(input.feeAmount) > 0) {
      await tx.insert(transactions).values({
        id: crypto.randomUUID(), type: "expense", amount: input.feeAmount,
        fromAccountId: input.fromAccountId, toAccountId: null, categoryId: null,
        performedById, description: `کارمزد انتقال بانکی${input.description.trim() ? ` · ${input.description.trim()}` : ""}`,
        transactionDate: new Date(`${input.transactionDate}T00:00:00.000Z`),
      });
    }
  });
  return { id };
}

export async function getWalletAccountIdentifiers(id: string) {
  const [account] = await db.select({
    cardNumberEncrypted: accounts.cardNumberEncrypted,
    ibanEncrypted: accounts.ibanEncrypted,
    accountNumberEncrypted: accounts.accountNumberEncrypted,
  }).from(accounts).where(and(eq(accounts.id, id), eq(accounts.isActive, true))).limit(1);
  if (!account) throw new Error("حساب پیدا نشد.");
  return {
    cardNumber: decryptAccountIdentifier(account.cardNumberEncrypted),
    iban: decryptAccountIdentifier(account.ibanEncrypted),
    accountNumber: decryptAccountIdentifier(account.accountNumberEncrypted),
  };
}

