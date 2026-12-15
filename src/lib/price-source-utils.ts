export function validatePriceSourceUrl(rawUrl: string, allowedHosts: string[]): URL {
  let url: URL;
  try { url = new URL(rawUrl); } catch { throw new Error("آدرس منبع قیمت معتبر نیست."); }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) {
    throw new Error("منبع قیمت باید HTTPS معتبر و بدون اطلاعات ورود در URL باشد.");
  }
  const host = url.hostname.toLowerCase();
  if (!allowedHosts.map((item) => item.trim().toLowerCase()).filter(Boolean).includes(host)) {
    throw new Error("دامنه این منبع در فهرست مجاز PRICE_SOURCE_ALLOWED_HOSTS نیست.");
  }
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("آدرس‌های محلی برای دریافت قیمت مجاز نیستند.");
  }
  return url;
}

export function readJsonPath(payload: unknown, path: string): unknown {
  if (!/^[A-Za-z_$][\w$]*(?:\.(?:[A-Za-z_$][\w$]*|\d+))*$/.test(path)) {
    throw new Error("مسیر JSON معتبر نیست؛ نمونه: data.price");
  }
  let current: unknown = payload;
  for (const part of path.split(".")) {
    if (part === "__proto__" || part === "prototype" || part === "constructor") throw new Error("مسیر JSON ناامن است.");
    if (current === null || typeof current !== "object" || !(part in current)) {
      throw new Error("فیلد قیمت در پاسخ منبع پیدا نشد.");
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function parsePositivePrice(value: unknown): number {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^(?:\d+)(?:\.\d{1,8})?$/.test(raw)) throw new Error("قیمت دریافتی باید عدد مثبت و بدون جداکننده باشد.");
  const price = Number(raw);
  if (!Number.isFinite(price) || price <= 0 || price > Number.MAX_SAFE_INTEGER) {
    throw new Error("قیمت دریافتی خارج از محدوده معتبر است.");
  }
  return price;
}
