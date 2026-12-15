import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, assetPrices, assetTransactions, assets, debtInstallments, debts, familyMembers, transactions } from "@/lib/db/schema";

const dateValue = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

const dateKey = (value: Date | string | null | undefined) => {
  if (!value) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
};
const today = () => new Date().toISOString().slice(0, 10);
const id = () => crypto.randomUUID();

export async function getAssetsDebtsSnapshot() {
  const [assetRows, operationRows, priceRows, debtRows, installmentRows] = await Promise.all([
    db.select().from(assets).where(eq(assets.isActive, true)).orderBy(desc(assets.createdAt)),
    db.select().from(assetTransactions).orderBy(asc(assetTransactions.transactionDate), asc(assetTransactions.createdAt)),
    db.select().from(assetPrices).orderBy(desc(assetPrices.recordedAt)),
    db.select().from(debts).orderBy(desc(debts.createdAt)),
    db.select().from(debtInstallments).orderBy(asc(debtInstallments.dueDate)),
  ]);
  const latestPrices = new Map<string, number>();
  for (const p of priceRows) if (!latestPrices.has(p.assetId)) latestPrices.set(p.assetId, Number(p.price));
  const assetsView = assetRows.map((asset) => {
    const ops = operationRows.filter((op) => op.assetId === asset.id);
    let quantity = 0, cost = 0, realized = 0;
    for (const op of ops) {
      const q = Number(op.quantity), gross = q * Number(op.unitPrice), fee = Number(op.fee);
      if (op.type === "buy") { quantity += q; cost += gross + fee; }
      else if (quantity > 0) {
        const average = cost / quantity;
        realized += gross - fee - average * q;
        cost -= average * q;
        quantity -= q;
      }
    }
    const averageCost = quantity > 0 ? cost / quantity : 0;
    const latestPrice = latestPrices.get(asset.id) ?? null;
    const valuationPrice = latestPrice ?? averageCost;
    return { ...asset, quantity, costBasis: cost, averageCost, latestPrice, currentValue: quantity * valuationPrice, unrealized: quantity * (valuationPrice - averageCost), realized, hasMarketPrice: latestPrice !== null };
  });
  const installments = installmentRows.map((row) => ({
    ...row, amount: String(row.amount), dueDate: dateKey(row.dueDate),
    status: row.status === "paid" ? "paid" : row.status === "overdue" || dateKey(row.dueDate) < today() ? "overdue" : "pending",
  }));
  return {
    assets: assetsView,
    debts: debtRows.map((d) => ({
      ...d, totalAmount: String(d.totalAmount), remainingAmount: String(d.remainingAmount),
      startDate: dateKey(d.startDate), dueDate: dateKey(d.dueDate),
      installments: installments.filter((i) => i.debtId === d.id),
    })),
    totals: {
      assetValue: assetsView.reduce((s, a) => s + a.currentValue, 0),
      assetCost: assetsView.reduce((s, a) => s + a.costBasis, 0),
      unrealized: assetsView.reduce((s, a) => s + a.unrealized, 0),
      realized: assetsView.reduce((s, a) => s + a.realized, 0),
      payable: debtRows.filter((d) => d.type === "payable" && d.status === "active").reduce((s, d) => s + Number(d.remainingAmount), 0),
      receivable: debtRows.filter((d) => d.type === "receivable" && d.status === "active").reduce((s, d) => s + Number(d.remainingAmount), 0),
    },
  };
}

export async function createAsset(input: { name: string; symbol: string; type: "gold"|"fund"|"stock"|"currency"|"other"; unit: string; purity: string }) {
  const assetId = id();
  await db.insert(assets).values({ id: assetId, name: input.name.trim(), symbol: input.symbol.trim() || null, type: input.type, unit: input.unit.trim(), purity: input.purity ? input.purity : null, isActive: true });
  return { id: assetId };
}

export async function recordAssetOperation(input: { assetId: string; type: "buy"|"sell"; quantity: string; unitPrice: string; fee: string; accountId: string; performedBy: string; transactionDate: string; description: string }) {
  const q = Number(input.quantity), price = Number(input.unitPrice), fee = Number(input.fee || 0);
  if (!(q > 0) || !(price > 0) || fee < 0 || (input.type === "sell" && fee >= q * price)) throw new Error("مقدار، قیمت و کارمزد را بررسی کنید.");
  const operationId = id(), ledgerId = id();
  await db.transaction(async (tx) => {
    const [asset] = await tx.select({ id: assets.id }).from(assets).where(and(eq(assets.id, input.assetId), eq(assets.isActive, true))).limit(1);
    const [account] = await tx.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.id, input.accountId), eq(accounts.isActive, true))).limit(1);
    if (!asset || !account) throw new Error("دارایی یا حساب انتخاب‌شده معتبر نیست.");
    const history = await tx.select({ type: assetTransactions.type, quantity: assetTransactions.quantity, unitPrice: assetTransactions.unitPrice, fee: assetTransactions.fee }).from(assetTransactions).where(eq(assetTransactions.assetId, input.assetId)).orderBy(asc(assetTransactions.transactionDate), asc(assetTransactions.createdAt));
    let owned = 0, basis = 0;
    for (const op of history) {
      const oq = Number(op.quantity), gross = oq * Number(op.unitPrice), ofee = Number(op.fee);
      if (op.type === "buy") { owned += oq; basis += gross + ofee; }
      else if (owned > 0) { const avg = basis / owned; basis -= avg * oq; owned -= oq; }
    }
    if (input.type === "sell" && q > owned + 1e-8) throw new Error("مقدار فروش از موجودی دارایی بیشتر است.");
    let actor: string | null = null;
    const actorName = input.performedBy.trim();
    if (actorName) {
      const [member] = await tx.select({ id: familyMembers.id }).from(familyMembers).where(and(eq(familyMembers.name, actorName), eq(familyMembers.isActive, true))).limit(1);
      actor = member?.id ?? id();
      if (!member) await tx.insert(familyMembers).values({ id: actor, name: actorName, isActive: true });
    }
    const amount = (q * price + (input.type === "buy" ? fee : -fee)).toFixed(2);
    await tx.insert(transactions).values({
      id: ledgerId, type: input.type === "buy" ? "asset_buy" : "asset_sell",
      amount, fromAccountId: input.type === "buy" ? input.accountId : null,
      toAccountId: input.type === "sell" ? input.accountId : null,
      performedById: actor, description: input.description.trim() || (input.type === "buy" ? "خرید دارایی" : "فروش دارایی"),
      transactionDate: dateValue(input.transactionDate),
    });
    await tx.insert(assetTransactions).values({
      id: operationId, assetId: input.assetId, type: input.type, quantity: input.quantity,
      unitPrice: input.unitPrice, fee: input.fee || "0", ledgerTransactionId: ledgerId,
      performedById: actor, transactionDate: dateValue(input.transactionDate), description: input.description.trim() || null,
    });
  });
  return { id: operationId };
}

export async function recordAssetPrice(input: { assetId: string; price: string }) {
  if (!(Number(input.price) > 0)) throw new Error("قیمت باید بیشتر از صفر باشد.");
  await db.insert(assetPrices).values({ id: id(), assetId: input.assetId, price: input.price });
  return { success: true };
}

export async function createDebt(input: { title: string; type: "payable"|"receivable"; personName: string; totalAmount: string; startDate: string; dueDate: string; description: string; firstInstallmentAmount: string; firstInstallmentDate: string }) {
  const total = Number(input.totalAmount), first = Number(input.firstInstallmentAmount || 0);
  if (!(total > 0) || first < 0 || first > total || (first > 0 && !input.firstInstallmentDate)) throw new Error("مبلغ بدهی یا قسط اول و تاریخ سررسید آن معتبر نیست.");
  const debtId = id();
  await db.transaction(async (tx) => {
    await tx.insert(debts).values({ id: debtId, title: input.title.trim(), type: input.type, personName: input.personName.trim() || null, totalAmount: input.totalAmount, remainingAmount: input.totalAmount, startDate: dateValue(input.startDate), dueDate: input.dueDate ? dateValue(input.dueDate) : null, description: input.description.trim() || null, status: "active" });
    if (first > 0 && input.firstInstallmentDate) await tx.insert(debtInstallments).values({ id: id(), debtId, amount: input.firstInstallmentAmount, dueDate: dateValue(input.firstInstallmentDate), status: "pending" });
  });
  return { id: debtId };
}

export async function addDebtInstallment(input: { debtId: string; amount: string; dueDate: string; description: string }) {
  if (!(Number(input.amount) > 0)) throw new Error("مبلغ قسط باید بیشتر از صفر باشد.");
  const [debt] = await db.select({ id: debts.id, remainingAmount: debts.remainingAmount, status: debts.status }).from(debts).where(eq(debts.id, input.debtId)).limit(1);
  const pendingRows = await db.select({ amount: debtInstallments.amount }).from(debtInstallments).where(and(eq(debtInstallments.debtId, input.debtId), eq(debtInstallments.status, "pending")));
  const planned = pendingRows.reduce((sum, row) => sum + Number(row.amount), 0);
  if (!debt || debt.status !== "active" || planned + Number(input.amount) > Number(debt.remainingAmount)) throw new Error("بدهی فعال نیست یا مجموع اقساط از مانده بدهی بیشتر است.");
  await db.insert(debtInstallments).values({ id: id(), debtId: input.debtId, amount: input.amount, dueDate: dateValue(input.dueDate), description: input.description.trim() || null, status: "pending" });
  return { success: true };
}

export async function payDebtInstallment(input: { installmentId: string; accountId: string; performedBy: string; transactionDate: string }) {
  await db.transaction(async (tx) => {
    const [installment] = await tx.select().from(debtInstallments).where(eq(debtInstallments.id, input.installmentId)).limit(1);
    if (!installment || installment.status === "paid") throw new Error("این قسط قبلاً پرداخت شده یا پیدا نشد.");
    const [debt] = await tx.select().from(debts).where(eq(debts.id, installment.debtId)).limit(1);
    const [account] = await tx.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.id, input.accountId), eq(accounts.isActive, true))).limit(1);
    if (!debt || debt.status !== "active" || !account) throw new Error("بدهی یا حساب انتخاب‌شده معتبر نیست.");
    const amount = Number(installment.amount);
    if (amount > Number(debt.remainingAmount)) throw new Error("مبلغ قسط از مانده بدهی بیشتر است.");
    let actor: string | null = null;
    const actorName = input.performedBy.trim();
    if (actorName) {
      const [member] = await tx.select({ id: familyMembers.id }).from(familyMembers).where(and(eq(familyMembers.name, actorName), eq(familyMembers.isActive, true))).limit(1);
      actor = member?.id ?? id();
      if (!member) await tx.insert(familyMembers).values({ id: actor, name: actorName, isActive: true });
    }
    const ledgerId = id();
    await tx.insert(transactions).values({
      id: ledgerId, type: "adjustment", amount: String(installment.amount),
      fromAccountId: debt.type === "payable" ? input.accountId : null,
      toAccountId: debt.type === "receivable" ? input.accountId : null,
      performedById: actor, description: debt.type === "payable" ? `پرداخت قسط: ${debt.title}` : `دریافت طلب: ${debt.title}`,
      transactionDate: dateValue(input.transactionDate),
    });
    const remaining = Math.max(0, Number(debt.remainingAmount) - amount);
    await tx.update(debtInstallments).set({ status: "paid", paidAt: new Date(), ledgerTransactionId: ledgerId }).where(eq(debtInstallments.id, installment.id));
    await tx.update(debts).set({ remainingAmount: remaining.toFixed(2), status: remaining <= 0.00001 ? "settled" : "active" }).where(eq(debts.id, debt.id));
  });
  return { success: true };
}
