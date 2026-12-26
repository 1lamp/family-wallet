import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, assetPrices, assetTransactions, assets, debtInstallments, debts, portfolioTradeSettings, priceSources, transactions } from "@/lib/db/schema";

const dateValue = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

const dateKey = (value: Date | string | null | undefined) => {
  if (!value) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
};
const today = () => new Date().toISOString().slice(0, 10);
const id = () => crypto.randomUUID();

export async function getPortfolioTradeSettings() {
  const [settings] = await db.select().from(portfolioTradeSettings).limit(1);
  if (settings) return settings;
  await db.insert(portfolioTradeSettings).values({
    id: "default",
    stockRoundTripFeeRate: "1.2512",
    fundEquityRoundTripFeeRate: "0.4695",
    fundMixedRoundTripFeeRate: "0.25375",
    fundGoldRoundTripFeeRate: "0.24",
    fundFixedIncomeRoundTripFeeRate: "0.075",
  }).onDuplicateKeyUpdate({ set: { id: "default" } });
  const [created] = await db.select().from(portfolioTradeSettings).limit(1);
  if (!created) throw new Error("تنظیمات کارمزد معاملات قابل بارگذاری نیست.");
  return created;
}

export async function savePortfolioTradeSettings(input: {
  stockRoundTripFeeRate: string;
  fundEquityRoundTripFeeRate: string;
  fundMixedRoundTripFeeRate: string;
  fundGoldRoundTripFeeRate: string;
  fundFixedIncomeRoundTripFeeRate: string;
}) {
  const values = {
    stockRoundTripFeeRate: input.stockRoundTripFeeRate,
    fundEquityRoundTripFeeRate: input.fundEquityRoundTripFeeRate,
    fundMixedRoundTripFeeRate: input.fundMixedRoundTripFeeRate,
    fundGoldRoundTripFeeRate: input.fundGoldRoundTripFeeRate,
    fundFixedIncomeRoundTripFeeRate: input.fundFixedIncomeRoundTripFeeRate,
  };
  for (const value of Object.values(values)) {
    const rate = Number(value);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      throw new Error("نرخ کارمزد باید عددی بین صفر تا ۱۰۰ درصد باشد.");
    }
  }
  await db.insert(portfolioTradeSettings).values({
    id: "default",
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Number(value).toFixed(6)])) as typeof values,
  }).onDuplicateKeyUpdate({ set: {
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Number(value).toFixed(6)])) as typeof values,
    updatedAt: new Date(),
  } });
  return getPortfolioTradeSettings();
}


async function getTablooUsdRateToman(): Promise<number | null> {
  try {
    const response = await fetch("https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/latest-toman.json", { cache: "no-store", signal: AbortSignal.timeout(7000) });
    if (!response.ok) return null;
    const payload = await response.json() as { data?: { categories?: Record<string, Array<{ symbol?: string; price?: number; currency?: string; stale?: boolean }>> } };
    const categories = payload.data?.categories;
    if (!categories || typeof categories !== "object" || Array.isArray(categories)) return null;
    const dollar = Object.values(categories).flat().find((item) => item.symbol === "USD_IRR_FREE");
    return dollar && dollar.currency === "IRT" && !dollar.stale && Number.isFinite(dollar.price) && Number(dollar.price) > 0 ? Number(dollar.price) : null;
  } catch { return null; }
}

const FIXED_COINS = [
  { id: "10000000-0000-4000-8000-000000000001", name: "سکه امامی", kind: "emami", symbol: "COIN_EMAMI_IRR" },
  { id: "10000000-0000-4000-8000-000000000002", name: "سکه بهار آزادی", kind: "bahar", symbol: "COIN_BAHAR_IRR" },
  { id: "10000000-0000-4000-8000-000000000003", name: "نیم سکه", kind: "half", symbol: "COIN_HALF_IRR" },
  { id: "10000000-0000-4000-8000-000000000004", name: "ربع سکه", kind: "quarter", symbol: "COIN_QUARTER_IRR" },
  { id: "10000000-0000-4000-8000-000000000005", name: "سکه گرمی", kind: "gram", symbol: "COIN_GRAMI_IRR" },
] as const;

async function ensureFixedCoinAssets() {
  const existing = await db.select({ id: assets.id, coinKind: assets.coinKind, isActive: assets.isActive })
    .from(assets).where(eq(assets.type, "coin"));
  for (const coin of FIXED_COINS) {
    const row = existing.find((item) => item.coinKind === coin.kind);
    if (row) {
      await db.update(assets).set({
        name: coin.name, symbol: coin.symbol, externalSymbol: coin.symbol,
        unit: "عدد", isActive: true,
      }).where(eq(assets.id, row.id));
    } else {
      await db.insert(assets).values({
        id: coin.id, name: coin.name, symbol: coin.symbol, externalSymbol: coin.symbol,
        type: "coin", coinKind: coin.kind, unit: "عدد", isActive: true,
      }).onDuplicateKeyUpdate({ set: {
        name: coin.name, symbol: coin.symbol, externalSymbol: coin.symbol,
        coinKind: coin.kind, unit: "عدد", isActive: true,
      }});
    }
  }
}

export async function getAssetsDebtsSnapshot() {
  await ensureFixedCoinAssets();
  await refreshAutomaticIranMarketPrices();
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
  const usdRateToman = await getTablooUsdRateToman();
  const commissionSettings = await getPortfolioTradeSettings();
  const coinKinds = ["emami", "bahar", "half", "quarter", "gram"] as const;
  const coinCounts = Object.fromEntries(coinKinds.map((kind) => [kind, assetsView.filter((asset) => asset.type === "coin" && asset.coinKind === kind).reduce((sum, asset) => sum + asset.quantity, 0)]));
  return {
    assets: [...assetsView].filter((asset) => !((asset.type === "stock" || asset.type === "fund") && asset.quantity <= 1e-8)).sort((a, b) => b.currentValue - a.currentValue),

    operations: operationRows.map((op) => { const instrument = assetRows.find((asset) => asset.id === op.assetId); return { ...op, assetName: instrument?.name ?? "", assetSymbol: instrument?.symbol ?? "", assetType: instrument?.type ?? "other", quantity: Number(op.quantity), unitPrice: Number(op.unitPrice), fee: Number(op.fee), transactionDate: dateKey(op.transactionDate) }; }).filter((op) => op.assetType === "stock" || op.assetType === "fund").sort((a, b) => b.transactionDate.localeCompare(a.transactionDate) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),

    commissionSettings,
    summary: {
      goldEquivalentGrams: assetsView.filter((asset) => asset.type === "gold").reduce((sum, asset) => sum + asset.quantity * (Number(asset.purity) || 18) / 18, 0),
      goldValue: assetsView.filter((asset) => asset.type === "gold").reduce((sum, asset) => sum + asset.currentValue, 0),
      currencyCryptoToman: assetsView.filter((asset) => asset.type === "currency" || asset.type === "crypto").reduce((sum, asset) => sum + asset.currentValue, 0),
      currencyCryptoUsd: usdRateToman ? assetsView.filter((asset) => asset.type === "currency" || asset.type === "crypto").reduce((sum, asset) => sum + asset.currentValue, 0) / usdRateToman : null,
      usdRateToman,
      coinCounts,
      coinValue: assetsView.filter((asset) => asset.type === "coin").reduce((sum, asset) => sum + asset.currentValue, 0),
      investmentValue: assetsView.filter((asset) => asset.type === "stock" || asset.type === "fund").reduce((sum, asset) => sum + asset.currentValue, 0),
    },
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


async function refreshAutomaticIranMarketPrices() {
  try {
    const rows = await db.select({
      id: assets.id, type: assets.type, purity: assets.purity,
      coinKind: assets.coinKind, externalSymbol: assets.externalSymbol,
    }).from(assets).where(eq(assets.isActive, true));
    const managed = rows.filter((asset) =>
      asset.type === "gold" || asset.type === "coin" ||
      ((asset.type === "currency" || asset.type === "crypto") && Boolean(asset.externalSymbol))
    );
    if (!managed.length) return;
    const response = await fetch("https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/latest-toman.json", {
      cache: "no-store", signal: AbortSignal.timeout(9000), headers: { accept: "application/json" },
    });
    if (!response.ok) return;
    const payload = await response.json() as { data?: { categories?: Record<string, Array<{ symbol?: string; price?: number; currency?: string; stale?: boolean }>> } };
    const categories = payload.data?.categories;
    if (!categories || typeof categories !== "object" || Array.isArray(categories)) return;
    const quotes = Object.values(categories).flat().filter((item) => item && typeof item === "object");
    const dollar = quotes.find((item) => item.symbol === "USD_IRR_FREE" && item.currency === "IRT" && !item.stale);
    const coinSymbols: Record<string, string> = {
      emami: "COIN_EMAMI_IRR", bahar: "COIN_BAHAR_IRR", half: "COIN_HALF_IRR",
      quarter: "COIN_QUARTER_IRR", gram: "COIN_GRAMI_IRR",
    };
    const recentRows = await db.select({ assetId: assetPrices.assetId, recordedAt: assetPrices.recordedAt })
      .from(assetPrices).where(inArray(assetPrices.assetId, managed.map((asset) => asset.id)))
      .orderBy(desc(assetPrices.recordedAt));
    const latestRecorded = new Map<string, number>();
    for (const row of recentRows) if (!latestRecorded.has(row.assetId)) latestRecorded.set(row.assetId, row.recordedAt.getTime());
    const inserts: Array<{ id: string; assetId: string; price: string; recordedAt: Date }> = [];
    for (const asset of managed) {
      const symbol = asset.type === "gold"
        ? Number(asset.purity) === 18 ? "GOLD_18K_IRR" : "GOLD_24K_IRR"
        : asset.type === "coin"
          ? coinSymbols[asset.coinKind ?? ""] ?? ""
          : (asset.externalSymbol ?? asset.symbol ?? "").trim();
      if (!symbol) continue;
      const quote = quotes.find((item) => item.symbol === symbol && !item.stale);
      if (!quote || !(Number(quote.price) > 0)) continue;
      let price = Number(quote.price);
      if (quote.currency === "USD") {
        if (!dollar || !(Number(dollar.price) > 0)) continue;
        price *= Number(dollar.price);
      } else if (quote.currency === "IRR") price /= 10;
      else if (quote.currency !== "IRT") continue;
      if (!Number.isFinite(price) || price <= 0) continue;
      const lastRecorded = latestRecorded.get(asset.id) ?? 0;
      if (Date.now() - lastRecorded < 15 * 60 * 1000) continue;
      inserts.push({ id: id(), assetId: asset.id, price: price.toFixed(2), recordedAt: new Date() });
    }
    if (inserts.length) await db.insert(assetPrices).values(inserts);
  } catch {
    // قیمت قبلی حفظ می‌شود؛ خطای منبع نباید مانع نمایش دفتر دارایی شود.
  }
}

export async function searchTsetmcInstruments(query: string) {
  const term = query.trim();
  if (term.length < 2) return [];
  const response = await fetch(`https://cdn.tsetmc.com/api/Instrument/GetInstrumentSearch/${encodeURIComponent(term)}`, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`جست‌وجوی نماد در TSETMC ناموفق بود: HTTP ${response.status}`);
  const payload = await response.json() as { instrumentSearch?: Array<Record<string, unknown>>; instrument?: Array<Record<string, unknown>> };
  const rows = payload.instrumentSearch ?? payload.instrument ?? [];
  return rows.slice(0, 15).map((row) => ({
    insCode: String(row.insCode ?? row.inscode ?? ""),
    symbol: String(row.lVal18AFC ?? row.symbol ?? row.instrument ?? ""),
    name: String(row.lVal30 ?? row.name ?? row.instrumentName ?? ""),
    market: String(row.flow ?? row.market ?? ""),
  })).filter((row) => row.insCode && (row.symbol || row.name));
}

export async function recordPortfolioTrade(input: {
  type: "stock" | "fund"; side: "buy" | "sell"; assetId: string; name: string; symbol: string; insCode: string;
  fundMarket: "listed" | "unlisted" | ""; fundCategory: "equity" | "mixed" | "gold_commodity" | "fixed_income" | ""; priceBasis: "nav_issue" | "nav_redeem" | "nav_statistical";
  quantity: string; unitPrice: string; accountId: string; performedById: string;
  transactionDate: string; description: string; isOpening?: boolean; openingFee?: string;
}) {
  const quantity = Number(input.quantity);
  const inputPrice = Number(input.unitPrice);
  if (!(quantity > 0) || !(inputPrice > 0)) throw new Error("تعداد و قیمت باید بزرگ‌تر از صفر باشند.");
  if (input.isOpening && input.side !== "buy") throw new Error("موجودی اولیه فقط برای ثبت دارایی موجود قابل استفاده است.");
  const unitPrice = input.type === "stock" ? inputPrice / 10 : inputPrice;
  const settings = await getPortfolioTradeSettings();
  const fundRates = {
    equity: Number(settings.fundEquityRoundTripFeeRate),
    mixed: Number(settings.fundMixedRoundTripFeeRate),
    gold_commodity: Number(settings.fundGoldRoundTripFeeRate),
    fixed_income: Number(settings.fundFixedIncomeRoundTripFeeRate),
  };
  const rate = input.type === "stock" ? Number(settings.stockRoundTripFeeRate) : fundRates[input.fundCategory as keyof typeof fundRates];
  if (!Number.isFinite(rate) || rate < 0) throw new Error("نوع صندوق را برای محاسبه کارمزد مشخص کنید.");
  const gross = quantity * unitPrice;
  // کل کارمزد رفت‌وبرگشت در زمان خرید به بهای تمام‌شده اضافه می‌شود؛
  // هنگام فروش دوباره کارمزدی کسر نمی‌کنیم تا هزینه فروش دوبار محاسبه نشود.
  const fee = input.isOpening ? Number(input.openingFee || 0) : input.side === "buy" ? gross * rate / 100 : 0;
  if (!Number.isFinite(fee) || fee < 0) throw new Error("کارمزد واردشده معتبر نیست.");
  const ledgerId = input.isOpening ? null : id(), operationId = id();
  await db.transaction(async (tx) => {
    let assetId = input.assetId;
    let assetType: "stock" | "fund" = input.type;
    if (input.side === "buy") {
      const symbol = input.symbol.trim();
      if (!symbol || !input.name.trim()) throw new Error("ابتدا نماد معتبر را جست‌وجو و انتخاب کنید.");
      const [existing] = await tx.select({ id: assets.id }).from(assets).where(and(eq(assets.type, input.type), eq(assets.symbol, symbol), eq(assets.isActive, true))).limit(1);
      if (existing) assetId = existing.id;
      else {
        assetId = id();
        await tx.insert(assets).values({ id: assetId, name: input.name.trim(), symbol, type: input.type, unit: input.type === "stock" ? "سهم" : "واحد", fundMarket: input.type === "fund" && input.fundMarket ? input.fundMarket : null, fundCategory: input.type === "fund" && input.fundCategory ? input.fundCategory : null, priceBasis: input.type === "fund" ? input.priceBasis : null, isActive: true });
      }
      if (input.type === "fund" && input.fundCategory) {
        await tx.update(assets).set({ fundCategory: input.fundCategory }).where(eq(assets.id, assetId));
      }
      if ((input.type === "stock" || (input.type === "fund" && input.fundMarket === "listed")) && input.insCode) {
        const [source] = await tx.select({ id: priceSources.id }).from(priceSources).where(and(eq(priceSources.assetId, assetId), eq(priceSources.provider, "tsetmc"))).limit(1);
        if (!source) await tx.insert(priceSources).values({ id: id(), assetId, name: `TSETMC · ${symbol}`, url: null, jsonPath: "closingPriceInfo.pClosing", provider: "tsetmc", externalSymbol: input.insCode, isActive: true });
      }
    }
    const [asset] = await tx.select({ id: assets.id, type: assets.type }).from(assets).where(and(eq(assets.id, assetId), eq(assets.isActive, true))).limit(1);
    const [account] = input.isOpening ? [null] : await tx.select({ id: accounts.id, isBrokerage: accounts.isBrokerage }).from(accounts).where(and(eq(accounts.id, input.accountId), eq(accounts.isActive, true))).limit(1);
    if (!asset || asset.type !== assetType || (!input.isOpening && !account)) throw new Error("نماد یا حساب تسویه معتبر نیست.");
    if (!input.isOpening && input.type === "stock" && !account?.isBrokerage) throw new Error("معاملات سهام فقط از حساب کارگزاری تسویه می‌شوند.");
    if (!input.isOpening && input.type === "fund" && account?.isBrokerage) throw new Error("صندوق باید از حساب غیرکارگزاری تسویه شود.");
    const history = await tx.select({ type: assetTransactions.type, quantity: assetTransactions.quantity, unitPrice: assetTransactions.unitPrice, fee: assetTransactions.fee }).from(assetTransactions).where(eq(assetTransactions.assetId, assetId)).orderBy(asc(assetTransactions.transactionDate), asc(assetTransactions.createdAt));
    let owned = 0, basis = 0;
    for (const op of history) {
      const q = Number(op.quantity), cost = q * Number(op.unitPrice), oldFee = Number(op.fee);
      if (op.type === "buy") { owned += q; basis += cost + oldFee; }
      else if (owned > 0) { const average = basis / owned; basis -= average * q; owned -= q; }
    }
    if (input.side === "sell" && quantity > owned + 1e-8) throw new Error("فروش بیشتر از موجودی مجاز نیست.");
    if (!input.isOpening && ledgerId) {
      const amount = (gross + (input.side === "buy" ? fee : -fee)).toFixed(2);
      await tx.insert(transactions).values({
        id: ledgerId, type: input.side === "buy" ? "asset_buy" : "asset_sell",
        amount, fromAccountId: input.side === "buy" ? input.accountId : null,
        toAccountId: input.side === "sell" ? input.accountId : null,
        performedById: input.performedById,
        description: input.description.trim() || `${input.side === "buy" ? "خرید" : "فروش"} ${assetType === "stock" ? "سهام" : "صندوق"}: ${input.symbol || input.name}`,
        transactionDate: dateValue(input.transactionDate),
      });
    }
    await tx.insert(assetTransactions).values({
      id: operationId, assetId, type: input.side, quantity: input.quantity, unitPrice: unitPrice.toFixed(2), fee: fee.toFixed(2),
      ledgerTransactionId: ledgerId, isOpening: Boolean(input.isOpening), performedById: input.performedById,
      transactionDate: dateValue(input.transactionDate), description: input.description.trim() || null,
    });
  });
  return { id: operationId, fee: fee.toFixed(2), feeRate: rate, unitPrice: unitPrice.toFixed(2) };
}

export async function refreshPortfolioQuote(assetId: string) {
  const [source] = await db.select().from(priceSources).where(and(eq(priceSources.assetId, assetId), eq(priceSources.provider, "tsetmc"), eq(priceSources.isActive, true))).limit(1);
  if (!source?.externalSymbol) throw new Error("منبع قیمت TSETMC برای این نماد تنظیم نشده است.");
  const response = await fetch(`https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/${encodeURIComponent(source.externalSymbol)}`, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`دریافت قیمت TSETMC ناموفق بود: HTTP ${response.status}`);
  const payload = await response.json() as { closingPriceInfo?: { pClosing?: number } };
  const rialPrice = Number(payload.closingPriceInfo?.pClosing);
  if (!Number.isFinite(rialPrice) || rialPrice <= 0) throw new Error("قیمت معتبر برای این نماد از TSETMC دریافت نشد.");
  const price = rialPrice / 10;
  await db.transaction(async (tx) => {
    await tx.insert(assetPrices).values({ id: id(), assetId, sourceId: source.id, price: price.toFixed(2), recordedAt: new Date() });
    await tx.update(priceSources).set({ lastFetchedAt: new Date(), lastError: null }).where(eq(priceSources.id, source.id));
  });
  return { success: true, price };
}

export async function createAsset(input: { name: string; symbol: string; externalSymbol: string; type: "gold"|"coin"|"crypto"|"fund"|"stock"|"currency"|"other"; unit: string; purity: string; coinKind: "full"|"half"|"quarter"|"gram"|"emami"|"bahar"|""; fundMarket: "listed"|"unlisted"|""; priceBasis: "nav_issue"|"nav_redeem"|"nav_statistical"|"" }) {
  const assetId = id();
  if (input.type === "gold" && ![18, 24].includes(Number(input.purity))) throw new Error("عیار طلا فقط می‌تواند ۱۸ یا ۲۴ باشد.");
  if ((input.type === "currency" || input.type === "crypto") && !input.externalSymbol.trim()) throw new Error("شناسه قیمت Iran Market الزامی است.");
  await db.insert(assets).values({ id: assetId, name: input.name.trim(), symbol: input.type === "gold" ? input.name.trim() : input.symbol.trim() || null, externalSymbol: input.type === "currency" || input.type === "crypto" ? input.externalSymbol.trim() : null, type: input.type, unit: input.type === "gold" ? "گرم" : input.unit.trim(), purity: input.type === "gold" ? input.purity : input.purity ? input.purity : null, coinKind: input.type === "coin" && input.coinKind ? input.coinKind : null, fundMarket: input.type === "fund" && input.fundMarket ? input.fundMarket : null, priceBasis: input.type === "fund" && input.priceBasis ? input.priceBasis : null, isActive: true });
  return { id: assetId };
}

export async function recordAssetOperation(input: { assetId: string; type: "buy"|"sell"; quantity: string; unitPrice: string; fee: string; accountId?: string; performedById: string; transactionDate: string; description: string; isOpening?: boolean }) {
  const q = Number(input.quantity), price = Number(input.unitPrice), fee = Number(input.fee || 0);
  if (!(q > 0) || !(price > 0) || fee < 0 || (input.type === "sell" && fee >= q * price) || (input.isOpening && input.type !== "buy")) throw new Error("مقدار، قیمت و کارمزد را بررسی کنید.");
  const operationId = id(), ledgerId = id();
  await db.transaction(async (tx) => {
    const [asset] = await tx.select({ id: assets.id, type: assets.type }).from(assets).where(and(eq(assets.id, input.assetId), eq(assets.isActive, true))).limit(1);
    const [account] = input.isOpening ? [null] : await tx.select({ id: accounts.id, accountType: accounts.accountType, isBrokerage: accounts.isBrokerage }).from(accounts).where(and(eq(accounts.id, input.accountId!), eq(accounts.isActive, true))).limit(1);
    if (!asset || (!input.isOpening && !account)) throw new Error("دارایی یا حساب انتخاب‌شده معتبر نیست.");
    if (!input.isOpening && asset.type === "stock" && !account?.isBrokerage) throw new Error("تسویه خرید و فروش سهام فقط از حساب علامت‌گذاری‌شده به‌عنوان کارگزاری انجام می‌شود.");
    if (!input.isOpening && asset.type === "fund" && account?.isBrokerage) throw new Error("برای صندوق، حساب بانکی یا کیف پول نقدی را انتخاب کنید.");
    const history = await tx.select({ type: assetTransactions.type, quantity: assetTransactions.quantity, unitPrice: assetTransactions.unitPrice, fee: assetTransactions.fee }).from(assetTransactions).where(eq(assetTransactions.assetId, input.assetId)).orderBy(asc(assetTransactions.transactionDate), asc(assetTransactions.createdAt));
    let owned = 0, basis = 0;
    for (const op of history) {
      const oq = Number(op.quantity), gross = oq * Number(op.unitPrice), ofee = Number(op.fee);
      if (op.type === "buy") { owned += oq; basis += gross + ofee; }
      else if (owned > 0) { const avg = basis / owned; basis -= avg * oq; owned -= oq; }
    }
    if (input.type === "sell" && q > owned + 1e-8) throw new Error("مقدار فروش از موجودی دارایی بیشتر است.");
    const actor = input.performedById;
    if (!input.isOpening) {
      const amount = (q * price + (input.type === "buy" ? fee : -fee)).toFixed(2);
      await tx.insert(transactions).values({
        id: ledgerId, type: input.type === "buy" ? "asset_buy" : "asset_sell",
        amount, fromAccountId: input.type === "buy" ? input.accountId! : null,
        toAccountId: input.type === "sell" ? input.accountId! : null,
        performedById: actor, description: input.description.trim() || (input.type === "buy" ? "خرید دارایی" : "فروش دارایی"),
        transactionDate: dateValue(input.transactionDate),
      });
    }
    await tx.insert(assetTransactions).values({
      id: operationId, assetId: input.assetId, type: input.type, quantity: input.quantity,
      unitPrice: input.unitPrice, fee: input.fee || "0", ledgerTransactionId: input.isOpening ? null : ledgerId, isOpening: Boolean(input.isOpening),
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

export async function createDebt(input: { title: string; type: "payable"|"receivable"; personName: string; totalAmount: string; dueDate: string; description: string }) {
  if (!(Number(input.totalAmount) > 0) || !input.dueDate) throw new Error("مبلغ و تاریخ سررسید باید مشخص باشند.");
  const debtId = id();
  await db.transaction(async (tx) => {
    await tx.insert(debts).values({ id: debtId, title: input.title.trim(), type: input.type, personName: input.personName.trim() || null, totalAmount: input.totalAmount, remainingAmount: input.totalAmount, startDate: dateValue(input.dueDate), dueDate: dateValue(input.dueDate), description: input.description.trim() || null, status: "active" });
    await tx.insert(debtInstallments).values({ id: id(), debtId, amount: input.totalAmount, dueDate: dateValue(input.dueDate), status: "pending", description: input.description.trim() || null });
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

export async function payDebtInstallment(input: { installmentId: string; accountId: string; performedById: string; transactionDate: string }) {
  await db.transaction(async (tx) => {
    const [installment] = await tx.select().from(debtInstallments).where(eq(debtInstallments.id, input.installmentId)).limit(1);
    if (!installment || installment.status === "paid") throw new Error("این قسط قبلاً پرداخت شده یا پیدا نشد.");
    const [debt] = await tx.select().from(debts).where(eq(debts.id, installment.debtId)).limit(1);
    const [account] = await tx.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.id, input.accountId), eq(accounts.isActive, true))).limit(1);
    if (!debt || debt.status !== "active" || !account) throw new Error("بدهی یا حساب انتخاب‌شده معتبر نیست.");
    const amount = Number(installment.amount);
    if (amount > Number(debt.remainingAmount)) throw new Error("مبلغ قسط از مانده بدهی بیشتر است.");
    const actor = input.performedById;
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
