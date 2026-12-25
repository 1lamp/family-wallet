import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { assetPrices, assets, priceSources } from "@/lib/db/schema";
import { parsePositivePrice, readJsonPath, validatePriceSourceUrl } from "@/lib/price-source-utils";

const id = () => crypto.randomUUID();
const allowedHosts = () => (process.env["PRICE_SOURCE_ALLOWED_HOSTS"] ?? "").split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => part < 0 || part > 255)) return true;
  const a = parts[0] ?? -1, b = parts[1] ?? -1, c = parts[2] ?? -1;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 0 && c === 2))) ||
    (a === 100 && b >= 64 && b <= 127) || a >= 224 ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113);
}

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) return isPrivateIpv4(ip);
  if (isIP(ip) === 6) {
    const value = ip.toLowerCase();
    return value === "::" || value === "::1" || value.startsWith("fc") ||
      value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") ||
      value.startsWith("fea") || value.startsWith("feb") || value.startsWith("ff") ||
      value.startsWith("::ffff:") || value.startsWith("2001:db8:");
  }
  return true;
}

async function assertPublicDestination(hostname: string): Promise<void> {
  const literal = isIP(hostname);
  const addresses = literal ? [{ address: hostname }] : await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some((item) => isPrivateIp(item.address))) {
    throw new Error("دامنه منبع به IP عمومی مجاز resolve نمی‌شود.");
  }
}

export async function listPriceSources() {
  const rows = await db.select({
    id: priceSources.id, assetId: priceSources.assetId, assetName: assets.name, assetType: assets.type,
    name: priceSources.name, url: priceSources.url, jsonPath: priceSources.jsonPath, provider: priceSources.provider, externalSymbol: priceSources.externalSymbol,
    isActive: priceSources.isActive, lastFetchedAt: priceSources.lastFetchedAt,
    lastError: priceSources.lastError,
  }).from(priceSources).innerJoin(assets, eq(priceSources.assetId, assets.id))
    .orderBy(desc(priceSources.createdAt));
  return rows.map((row) => ({ ...row, lastFetchedAt: row.lastFetchedAt?.toISOString() ?? null }));
}

export async function createPriceSource(input: { assetId: string; name: string; url: string; jsonPath: string; provider: "custom"|"tabloo"|"tsetmc"; externalSymbol: string }) {
  const url = input.provider === "custom" ? validatePriceSourceUrl(input.url, allowedHosts()) : null;
  const [asset] = await db.select({ id: assets.id }).from(assets).where(and(eq(assets.id, input.assetId), eq(assets.isActive, true))).limit(1);
  if (!asset) throw new Error("دارایی فعال انتخاب‌شده پیدا نشد.");
  if (!/^[A-Za-z_$][\w$]*(?:\.(?:[A-Za-z_$][\w$]*|\d+))*$/.test(input.jsonPath)) {
    throw new Error("مسیر JSON معتبر نیست؛ نمونه: data.price");
  }
  const sourceId = id();
  await db.insert(priceSources).values({
    id: sourceId, assetId: input.assetId, name: input.name.trim(),
    url: url?.toString() ?? null, jsonPath: input.jsonPath.trim() || "price", provider: input.provider, externalSymbol: input.externalSymbol.trim(), isActive: true,
  });
  return { id: sourceId };
}

export async function setPriceSourceActive(input: { id: string; isActive: boolean }) {
  await db.update(priceSources).set({ isActive: input.isActive }).where(eq(priceSources.id, input.id));
  return { success: true };
}

export async function deletePriceSource(sourceId: string) {
  const [source] = await db.select({ id: priceSources.id }).from(priceSources).where(eq(priceSources.id, sourceId)).limit(1);
  if (!source) throw new Error("منبع قیمت پیدا نشد.");
  await db.transaction(async (tx) => {
    await tx.update(assetPrices).set({ sourceId: null }).where(eq(assetPrices.sourceId, sourceId));
    await tx.delete(priceSources).where(eq(priceSources.id, sourceId));
  });
  return { success: true };
}

export async function fetchPriceSource(sourceId: string) {
  const [source] = await db.select().from(priceSources).where(and(eq(priceSources.id, sourceId), eq(priceSources.isActive, true))).limit(1);
  if (!source) throw new Error("منبع قیمت فعال پیدا نشد.");
  const assetId = source.assetId;
  if (!assetId) throw new Error("این منبع قیمت به دارایی مشخصی متصل نیست.");
  try {
    let payload: unknown;
    if (source.provider === "tabloo") {
      const response = await fetch("https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/latest-toman.json", { cache: "no-store", signal: AbortSignal.timeout(12000), headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`دریافت Iran Market ناموفق بود: HTTP ${response.status}`);
      payload = await response.json();
      const marketData = (payload as { data?: { categories?: Record<string, Array<{ symbol?: string; price?: number; currency?: string; stale?: boolean }>> } }).data;
      const categories = marketData?.categories;
      if (!categories || typeof categories !== "object" || Array.isArray(categories)) throw new Error("ساختار پاسخ Iran Market معتبر نیست؛ انتظار data.categories می‌رفت.");
      const data = Object.values(categories).flat().filter((item) => item && typeof item === "object");
      const [linkedAsset] = await db.select({ type: assets.type, purity: assets.purity })
        .from(assets).where(eq(assets.id, assetId)).limit(1);
      const requestedSymbol = source.externalSymbol.trim();
      const purity = Number(linkedAsset?.purity);
      const isGold = linkedAsset?.type === "gold";
      const normalizedSymbol = isGold
        ? purity === 18 ? "GOLD_18K_IRR" : "GOLD_24K_IRR"
        : requestedSymbol === "COIN_QUARTER-IRR" ? "COIN_QUARTER_IRR" : requestedSymbol;
      const quote = data.find((item) => item.symbol === normalizedSymbol);
      if (!quote) throw new Error(isGold
        ? `قیمت مرجع طلای عیار ${purity || "نامشخص"} از Iran Market پیدا نشد؛ نماد مرجع ${normalizedSymbol} است.`
        : `نماد ${requestedSymbol} در داده‌های فعلی Iran Market وجود ندارد. شناسه صحیح ربع‌سکه COIN_QUARTER_IRR است.`);
      if (quote.stale) throw new Error(`قیمت نماد ${normalizedSymbol} در Iran Market قدیمی است؛ آخرین زمان ثبت: ${quote.timestamp_tehran ?? quote.timestamp ?? "نامشخص"}.`);
      if (!(Number(quote.price) > 0)) throw new Error(`قیمت نماد ${normalizedSymbol} در Iran Market معتبر نیست.`);
      let price = Number(quote.price);
      // قیمت‌های مرجع ۱۸ و ۲۴ عیار به‌صورت مستقیم استفاده می‌شوند؛
      // عیارهای دیگر بر مبنای قیمت هر گرم طلای ۲۴ عیار ارزش‌گذاری می‌شوند.
      if (isGold && purity > 0 && purity !== 18 && purity !== 24) price *= purity / 24;
      if (quote.currency === "USD") {
        const dollar = data.find((item) => item.symbol === "USD_IRR_FREE" && item.currency === "IRT" && !item.stale);
        if (!dollar || !(Number(dollar.price) > 0)) throw new Error("نرخ دلار آزاد برای تبدیل قیمت دلاری در Iran Market موجود نیست.");
        price *= Number(dollar.price);
      } else if (quote.currency === "IRR") price /= 10;
      else if (quote.currency !== "IRT") throw new Error(`واحد پول ${quote.currency ?? "نامشخص"} برای تبدیل خودکار به تومان پشتیبانی نمی‌شود.`);
      await db.transaction(async (tx) => {
        await tx.insert(assetPrices).values({ id: id(), assetId, sourceId: source.id, price: price.toFixed(2), recordedAt: new Date() });
        await tx.update(priceSources).set({ lastFetchedAt: new Date(), lastError: null }).where(eq(priceSources.id, source.id));
      });
      return { success: true, price, recordedAt: new Date().toISOString() };
    }
    if (source.provider === "tsetmc") {
      if (!source.externalSymbol) throw new Error("کد InsCode نماد TSETMC وارد نشده است.");
      const response = await fetch(`https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/${encodeURIComponent(source.externalSymbol)}`, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`دریافت TSETMC ناموفق بود: HTTP ${response.status}`);
      const quote = await response.json() as { closingPriceInfo?: { pClosing?: number } };
      const rialPrice = parsePositivePrice(quote.closingPriceInfo?.pClosing);
      const price = rialPrice / 10;
      await db.transaction(async (tx) => {
        await tx.insert(assetPrices).values({ id: id(), assetId, sourceId: source.id, price: price.toFixed(2), recordedAt: new Date() });
        await tx.update(priceSources).set({ lastFetchedAt: new Date(), lastError: null }).where(eq(priceSources.id, source.id));
      });
      return { success: true, price, recordedAt: new Date().toISOString() };
    }
    if (!source.url) throw new Error("آدرس منبع قیمت ثبت نشده است.");
    const url = validatePriceSourceUrl(source.url, allowedHosts());
    await assertPublicDestination(url.hostname);
    const response = await fetch(url, {
      method: "GET", redirect: "error", cache: "no-store",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`پاسخ منبع قیمت ناموفق بود: HTTP ${response.status}`);
    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > 1_000_000) throw new Error("حجم پاسخ منبع بیش از ۱ مگابایت است.");
    const body = await response.text();
    if (body.length > 1_000_000) throw new Error("حجم پاسخ منبع بیش از ۱ مگابایت است.");
    payload = JSON.parse(body);
    const price = parsePositivePrice(readJsonPath(payload, source.jsonPath));
    await db.transaction(async (tx) => {
      await tx.insert(assetPrices).values({ id: id(), assetId, sourceId: source.id, price: price.toFixed(2), recordedAt: new Date() });
      await tx.update(priceSources).set({ lastFetchedAt: new Date(), lastError: null }).where(eq(priceSources.id, source.id));
    });
    return { success: true, price, recordedAt: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 1000) : "خطای نامشخص هنگام دریافت قیمت";
    await db.update(priceSources).set({ lastError: message }).where(eq(priceSources.id, source.id));
    throw new Error(message);
  }
}
