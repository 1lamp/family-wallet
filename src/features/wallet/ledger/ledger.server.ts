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
  walletSettings,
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

export async function getWalletSnapshot(currentMemberId?: string) {
  const fromAccount = alias(accounts, "from_account");
  const toAccount = alias(accounts, "to_account");

  const [accountRows, ledgerRows, recentRows, memberRows, settingsRows] = await Promise.all([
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
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(100),
    db.select({ id: familyMembers.id, name: familyMembers.name }).from(familyMembers).where(eq(familyMembers.isActive, true)).orderBy(familyMembers.createdAt),
    db.select({ key: walletSettings.key, value: walletSettings.value }).from(walletSettings),
  ]);

  accountRows.sort((a, b) => {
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
    brokerageLinkedBankAccountId: settingsRows.find((setting) => setting.key === "brokerage_linked_bank_account_id")?.value ?? null,
    totals: {
      balance: mappedAccounts.reduce((sum, account) => sum + account.balance, 0),
      income: monthlyIncome,
      expense: monthlyExpense,
      netFlow: monthlyIncome - monthlyExpense,
    },
  };
}

export async function addWalletAccount(input: {
  bankName: string;
  accountType: "bank" | "wallet" | "cash" | "brokerage";
  initialBalance: string;
  ownerMemberId: string | null;
  cardNumber: string;
  iban: string;
  accountNumber: string;
  paymentPriority: number;
}) {
  const id = crypto.randomUUID();
  const owner = input.ownerMemberId ? (await db.select({ name: familyMembers.name }).from(familyMembers).where(and(eq(familyMembers.id, input.ownerMemberId), eq(familyMembers.isActive, true))).limit(1))[0] : null;
  if (input.accountType === "bank" && !input.ownerMemberId) throw new Error("صاحب حساب را انتخاب کنید.");
  if (input.ownerMemberId && !owner) throw new Error("صاحب حساب انتخاب‌شده معتبر یا فعال نیست.");
  if (input.accountType === "bank" && !input.bankName.trim()) throw new Error("نام بانک را از تشخیص خودکار یا به‌صورت دستی وارد کنید.");
  const accountLabel = input.accountType === "bank"
    ? [input.bankName.trim(), owner?.name ?? ""].filter(Boolean).join(" ")
    : ({ wallet: "کیف پول", cash: "کیف پول نقد", brokerage: "موجودی کارگزاری" }[input.accountType] + (owner?.name ? ` ${owner.name}` : ""));
  await db.insert(accounts).values({
    id,
    name: accountLabel || "حساب جدید",
    bankName: input.bankName.trim() || null,
    ownerMemberId: input.ownerMemberId,
    cardNumberEncrypted: encryptAccountIdentifier(input.cardNumber),
    ibanEncrypted: encryptAccountIdentifier(input.iban),
    accountNumberEncrypted: encryptAccountIdentifier(input.accountNumber),
    cardLast4: normalizeDigits(input.cardNumber).replace(/\D/g, "").slice(-4) || null,
    ibanLast4: normalizeDigits(input.iban).replace(/\s/g, "").slice(-4) || null,
    accountNumberLast4: normalizeDigits(input.accountNumber).replace(/\D/g, "").slice(-4) || null,
    paymentPriority: input.paymentPriority,
    accountType: input.accountType,
    initialBalance: input.initialBalance,
    isActive: true,
  });
  return { id };
}

export async function updateWalletAccount(id: string, input: {
  bankName: string;
  accountType: "bank" | "wallet" | "cash" | "brokerage";
  ownerMemberId: string | null;
  cardNumber: string;
  iban: string;
  accountNumber: string;
  paymentPriority: number;
}) {
  const owner = input.ownerMemberId ? (await db.select({ name: familyMembers.name }).from(familyMembers).where(and(eq(familyMembers.id, input.ownerMemberId), eq(familyMembers.isActive, true))).limit(1))[0] : null;
  if (input.accountType === "bank" && !input.ownerMemberId) throw new Error("صاحب حساب را انتخاب کنید.");
  if (input.ownerMemberId && !owner) throw new Error("صاحب حساب انتخاب‌شده معتبر یا فعال نیست.");
  if (input.accountType === "bank" && !input.bankName.trim()) throw new Error("نام بانک را وارد کنید.");
  const accountLabel = input.accountType === "bank"
    ? [input.bankName.trim(), owner?.name ?? ""].filter(Boolean).join(" ")
    : ({ wallet: "کیف پول", cash: "کیف پول نقد", brokerage: "موجودی کارگزاری" }[input.accountType] + (owner?.name ? ` ${owner.name}` : ""));
  await db.update(accounts).set({
    name: accountLabel || "حساب جدید",
    bankName: input.bankName.trim() || null,
    ownerMemberId: input.ownerMemberId,
    ...(input.cardNumber.trim() ? { cardNumberEncrypted: encryptAccountIdentifier(input.cardNumber), cardLast4: normalizeDigits(input.cardNumber).replace(/\D/g, "").slice(-4) } : {}),
    ...(input.iban.trim() ? { ibanEncrypted: encryptAccountIdentifier(input.iban), ibanLast4: normalizeDigits(input.iban).replace(/\s/g, "").slice(-4) } : {}),
    ...(input.accountNumber.trim() ? { accountNumberEncrypted: encryptAccountIdentifier(input.accountNumber), accountNumberLast4: normalizeDigits(input.accountNumber).replace(/\D/g, "").slice(-4) } : {}),
    paymentPriority: input.paymentPriority,
    accountType: input.accountType,
  }).where(and(eq(accounts.id, id), eq(accounts.isActive, true)));
  return { success: true };
}

export async function archiveWalletAccount(id: string) {
  const [account] = await db.select({ initialBalance: accounts.initialBalance })
    .from(accounts).where(eq(accounts.id, id)).limit(1);
  if (!account) throw new Error("حساب پیدا نشد.");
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
    if (input.type === "transfer") {
      const from = validAccounts.find((account) => account.id === input.fromAccountId);
      const to = validAccounts.find((account) => account.id === input.toAccountId);
      if (from?.accountType === "brokerage" || to?.accountType === "brokerage") {
        const [linked] = await tx.select({ value: walletSettings.value }).from(walletSettings).where(eq(walletSettings.key, "brokerage_linked_bank_account_id")).limit(1);
        if (!linked?.value) throw new Error("ابتدا حساب بانکی متصل به کارگزاری را در تنظیمات انتخاب کن.");
        if (to?.accountType === "brokerage" && input.fromAccountId !== linked.value) throw new Error("واریز به کارگزاری باید از حساب بانکی متصل انجام شود.");
        if (from?.accountType === "brokerage" && input.toAccountId !== linked.value) throw new Error("برداشت از کارگزاری باید به حساب بانکی متصل انجام شود.");
      }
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

export async function setBrokerageLinkedBankAccount(accountId: string) {
  const [account] = await db.select({ id: accounts.id, accountType: accounts.accountType }).from(accounts).where(and(eq(accounts.id, accountId), eq(accounts.isActive, true))).limit(1);
  if (!account || account.accountType !== "bank") throw new Error("حساب متصل باید یک حساب بانکی فعال باشد.");
  await db.insert(walletSettings).values({ key: "brokerage_linked_bank_account_id", value: accountId }).onDuplicateKeyUpdate({ set: { value: accountId } });
  return { success: true };
}
