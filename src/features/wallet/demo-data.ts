// Visual-preview fixtures only. Never use these as a production financial ledger.
export type TransactionType = 'income' | 'expense' | 'transfer' | 'purchase' | 'sale' | 'debt' | 'receivable';
export type PreviewTransaction = { id: string; description: string; amount: number; type: TransactionType; category: string; account: string; actor: string; date: string; preview?: boolean };
export const typeLabels: Record<TransactionType, string> = { income: 'درآمد', expense: 'هزینه', transfer: 'انتقال', purchase: 'خرید دارایی', sale: 'فروش دارایی', debt: 'بدهی', receivable: 'مطالبه' };
export const demoAccounts = [
  { id: 'saman-behnam', bank: 'بانک سامان', holder: 'بهنام', balance: 248_500_000, type: 'کوتاه‌مدت', mark: 'سامان', tone: 'bank-blue', lastDate: '2026-12-07' },
  { id: 'saman-mahdieh', bank: 'بانک سامان', holder: 'مهدیه', balance: 137_800_000, type: 'کوتاه‌مدت', mark: 'سامان', tone: 'bank-blue', lastDate: '2026-12-06' },
  { id: 'sepah-behnam', bank: 'بانک سپه', holder: 'بهنام', balance: 62_400_000, type: 'جاری', mark: 'سپه', tone: 'bank-amber', lastDate: '2026-12-05' },
  { id: 'pasargad-mahdieh', bank: 'بانک پاسارگاد', holder: 'مهدیه', balance: 37_300_000, type: 'پس‌انداز', mark: 'پ', tone: 'bank-teal', lastDate: '2026-12-04' },
];
export const previewWalletAccounts = demoAccounts.map((account) => ({
  id: account.id,
  name: `${account.bank} — ${account.holder}`,
  bankName: account.bank,
  accountType: "bank" as const,
  initialBalance: String(account.balance),
}));

export const demoTransactions: PreviewTransaction[] = [
  { id: 'demo-1', description: 'خرید هفتگی خانه', amount: 2_450_000, type: 'expense', category: 'خرید و مواد غذایی', account: 'saman-behnam', actor: 'بهنام', date: '2026-12-07' },
  { id: 'demo-2', description: 'حقوق آذر ماه', amount: 48_000_000, type: 'income', category: 'حقوق و دستمزد', account: 'saman-mahdieh', actor: 'مهدیه', date: '2026-12-06' },
  { id: 'demo-3', description: 'انتقال به حساب پس‌انداز', amount: 10_000_000, type: 'transfer', category: 'بین حساب‌ها', account: 'saman-behnam', actor: 'بهنام', date: '2026-12-06' },
  { id: 'demo-4', description: 'خرید صندوق طلای لوتوس', amount: 15_000_000, type: 'purchase', category: 'سرمایه‌گذاری', account: 'saman-behnam', actor: 'بهنام', date: '2026-12-05' },
  { id: 'demo-5', description: 'قبض اینترنت خانه', amount: 650_000, type: 'expense', category: 'قبوض و خدمات', account: 'sepah-behnam', actor: 'بهنام', date: '2026-12-05' },
];
export const demoTrend = [
  { month: 'تیر', value: 1850, previous: 1680 }, { month: 'مرداد', value: 1970, previous: 1730 }, { month: 'شهریور', value: 1935, previous: 1810 }, { month: 'مهر', value: 2170, previous: 1850 }, { month: 'آبان', value: 2300, previous: 1920 }, { month: 'آذر', value: 2486, previous: 2050 },
];
export const demoYearTrend = [
  { month: 'فروردین', value: 1520, previous: 1320 }, { month: 'اردیبهشت', value: 1660, previous: 1420 }, { month: 'خرداد', value: 1740, previous: 1490 }, ...demoTrend,
];
export const allocation = [
  { name: 'طلا و سکه', value: 1190, share: '۴۵٫۷٪', color: 'var(--asset-gold)' },
  { name: 'صندوق‌های سرمایه‌گذاری', value: 620, share: '۲۳٫۸٪', color: 'var(--asset-fund)' },
  { name: 'حساب‌ها و وجه نقد', value: 486, share: '۱۸٫۶٪', color: 'var(--asset-cash)' },
  { name: 'سهام', value: 190, share: '۷٫۳٪', color: 'var(--asset-stock)' },
  { name: 'مطالبات', value: 120, share: '۴٫۶٪', color: 'var(--asset-receivable)' },
];
