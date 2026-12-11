import { normalizeDigits } from '@/lib/persian';
import type { TransactionType } from './demo-data';
export type TransactionDraft = { type: TransactionType; description: string; amount: string; account: string; destination: string; category: string; date: string; asset: string; quantity: string; counterparty: string };
export function parseAmount(value: string): number | null {
  const normalized = normalizeDigits(value).replace(/[,٬\s]/g, '');
  if (!/^\d+$/.test(normalized)) return null;
  const amount = Number(normalized);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}
export function validatePreview(draft: TransactionDraft): string | null {
  if (!draft.description.trim()) return 'شرح تراکنش را وارد کنید.';
  if (parseAmount(draft.amount) === null) return 'مبلغ معتبر و بیشتر از صفر وارد کنید.';
  if (!draft.account) return 'حساب را انتخاب کنید.';
  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(normalizeDigits(draft.date))) return 'تاریخ شمسی را به صورت ۱۴۰۵/۰۹/۱۶ وارد کنید.';
  const [, month, day] = normalizeDigits(draft.date).split('/').map(Number);
  if (!month || !day || month > 12 || day > (month <= 6 ? 31 : 30)) return 'تاریخ شمسی معتبر وارد کنید.';
  if (draft.type === 'transfer') {
    if (!draft.destination) return 'حساب مقصد را انتخاب کنید.';
    if (draft.account === draft.destination) return 'حساب مبدأ و مقصد باید متفاوت باشند.';
  }
  if ((draft.type === 'purchase' || draft.type === 'sale') && (!draft.asset.trim() || !draft.quantity.trim())) return 'دارایی و مقدار را مشخص کنید.';
  if ((draft.type === 'debt' || draft.type === 'receivable') && !draft.counterparty.trim()) return 'طرف حساب را مشخص کنید.';
  return null;
}
// Preview classification only; authoritative ledger calculations belong on the server.
export function financialEffect(type: TransactionType) {
  switch (type) {
    case 'income': return { income: true, expense: false, description: 'افزایش موجودی حساب و درآمد خانواده' };
    case 'expense': return { income: false, expense: true, description: 'کاهش موجودی حساب و افزایش هزینه خانواده' };
    case 'transfer': return { income: false, expense: false, description: 'جابه‌جایی بین دو حساب؛ بدون تغییر درآمد، هزینه یا خالص دارایی' };
    case 'purchase': return { income: false, expense: false, description: 'کاهش وجه نقد و افزایش دارایی سرمایه‌گذاری؛ بدون ثبت هزینه مصرفی' };
    case 'sale': return { income: false, expense: false, description: 'افزایش وجه نقد و کاهش دارایی سرمایه‌گذاری؛ سود نیازمند محاسبه بهای تمام‌شده است' };
    case 'debt': return { income: false, expense: false, description: 'افزایش بدهی خانواده؛ دریافت وجه باید در دفتر مالی ثبت شود' };
    case 'receivable': return { income: false, expense: false, description: 'ثبت طلب خانواده از طرف حساب؛ بدون ثبت درآمد' };
  }
}
