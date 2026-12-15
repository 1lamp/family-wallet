import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function encryptionKey() {
  const raw = process.env.BANK_ACCOUNT_ENCRYPTION_KEY ?? "";
  if (!/^[a-fA-F0-9]{64}$/.test(raw)) throw new Error("برای ذخیره امن شماره حساب‌ها، BANK_ACCOUNT_ENCRYPTION_KEY باید یک کلید ۶۴ رقمی hex در فایل .env باشد.");
  return Buffer.from(raw, "hex");
}
export function encryptAccountIdentifier(value: string | null | undefined) {
  const normalized = value?.trim();
  if (!normalized) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
  return [iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
}
export function decryptAccountIdentifier(value: string | null | undefined) {
  if (!value) return null;
  const [ivHex, tagHex, dataHex] = value.split(":");
  if (!ivHex || !tagHex || !dataHex) throw new Error("قالب اطلاعات رمزگذاری‌شده حساب معتبر نیست.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}
export function maskIdentifier(value: string | null | undefined, visible = 4) {
  if (!value) return null;
  const clean = value.replace(/\\s/g, "");
  return `•••• •••• •••• ${clean.slice(-visible)}`;
}
