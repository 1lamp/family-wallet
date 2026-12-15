import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { db } from "@/lib/db";
import { authSessions, familyMembers } from "@/lib/db/schema";

const COOKIE = "family_wallet_session";
const SESSION_DAYS = 14;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const passwordHash = (password: string, salt = randomBytes(16).toString("hex")) =>
  `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
function verifyPassword(password: string, stored: string) {
  const [scheme, salt, digest] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !digest) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(digest, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function cookieToken() {
  const cookie = getRequestHeader("cookie") ?? "";
  const item = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(COOKIE + "="));
  return item ? decodeURIComponent(item.slice(COOKIE.length + 1)) : "";
}
function setCookie(value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  setResponseHeader("Set-Cookie", `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}
export type AuthUser = { id: string; name: string; username: string; role: "admin" | "member" };
export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = cookieToken();
  if (!token) return null;
  const now = new Date();
  const [row] = await db.select({
    id: familyMembers.id, name: familyMembers.name, username: familyMembers.username, role: familyMembers.role,
  }).from(authSessions).innerJoin(familyMembers, eq(authSessions.memberId, familyMembers.id))
    .where(and(eq(authSessions.tokenHash, hash(token)), gt(authSessions.expiresAt, now), eq(familyMembers.isActive, true))).limit(1);
  if (!row?.username) return null;
  return { id: row.id, name: row.name, username: row.username, role: row.role };
}
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("برای ادامه ابتدا وارد حساب کاربری شوید.");
  return user;
}
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("فقط مدیر خانواده اجازه انجام این کار را دارد.");
  return user;
}
export async function authStatus() {
  const [admin] = await db.select({ id: familyMembers.id }).from(familyMembers)
    .where(and(eq(familyMembers.role, "admin"), eq(familyMembers.isActive, true))).limit(1);
  return { needsSetup: !admin, user: await getCurrentUser() };
}
export async function setupInitialAdmin(input: { name: string; username: string; password: string }) {
  const [admin] = await db.select({ id: familyMembers.id }).from(familyMembers)
    .where(and(eq(familyMembers.role, "admin"), eq(familyMembers.isActive, true))).limit(1);
  if (admin) throw new Error("راه‌اندازی اولیه قبلاً انجام شده است؛ از صفحه ورود استفاده کنید.");
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,80}$/.test(username)) throw new Error("نام کاربری باید حداقل ۳ حرف و فقط شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.");
  if (input.password.length < 10) throw new Error("رمز عبور باید حداقل ۱۰ کاراکتر باشد.");
  const id = crypto.randomUUID();
  await db.insert(familyMembers).values({ id, name: input.name.trim(), username, passwordHash: passwordHash(input.password), role: "admin", isActive: true });
  await startSession(id);
  return { success: true };
}
async function startSession(memberId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await db.insert(authSessions).values({ id: crypto.randomUUID(), memberId, tokenHash: hash(token), expiresAt });
  await db.update(familyMembers).set({ lastLoginAt: new Date() }).where(eq(familyMembers.id, memberId));
  setCookie(token, SESSION_DAYS * 86400);
}
export async function login(input: { username: string; password: string }) {
  const username = input.username.trim().toLowerCase();
  const [member] = await db.select().from(familyMembers)
    .where(and(eq(familyMembers.username, username), eq(familyMembers.isActive, true))).limit(1);
  if (!member?.passwordHash || !verifyPassword(input.password, member.passwordHash)) {
    throw new Error("نام کاربری یا رمز عبور صحیح نیست.");
  }
  await startSession(member.id);
  return { success: true };
}
export async function logout() {
  const token = cookieToken();
  if (token) await db.delete(authSessions).where(eq(authSessions.tokenHash, hash(token)));
  setCookie("", 0);
  return { success: true };
}
export async function createMember(input: { name: string; username: string; password: string }) {
  await requireAdmin();
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,80}$/.test(username)) throw new Error("نام کاربری معتبر نیست.");
  if (input.password.length < 10) throw new Error("رمز عبور باید حداقل ۱۰ کاراکتر باشد.");
  const id = crypto.randomUUID();
  try {
    await db.insert(familyMembers).values({ id, name: input.name.trim(), username, passwordHash: passwordHash(input.password), role: "member", isActive: true });
  } catch { throw new Error("این نام کاربری قبلاً استفاده شده است."); }
  return { id };
}
export async function listMembers() {
  await requireAdmin();
  return db.select({ id: familyMembers.id, name: familyMembers.name, username: familyMembers.username, role: familyMembers.role, isActive: familyMembers.isActive, lastLoginAt: familyMembers.lastLoginAt })
    .from(familyMembers).orderBy(familyMembers.createdAt);
}
export async function deactivateMember(id: string) {
  const admin = await requireAdmin();
  if (id === admin.id) throw new Error("مدیر فعلی نمی‌تواند حساب خودش را غیرفعال کند.");
  const [target] = await db.select({ role: familyMembers.role }).from(familyMembers).where(eq(familyMembers.id, id)).limit(1);
  if (!target || target.role !== "member") throw new Error("فقط حساب اعضای عادی خانواده قابل غیرفعال‌سازی است.");
  await db.update(familyMembers).set({ isActive: false }).where(eq(familyMembers.id, id));
  await db.delete(authSessions).where(eq(authSessions.memberId, id));
  return { success: true };
}
