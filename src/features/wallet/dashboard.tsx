
import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Coins,
  CreditCard,
  Ellipsis,
  FileChartColumn,
  Flag,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Repeat2,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Target,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

import {
  AllocationChart,
  NetWorthChart,
} from '@/components/finance/wallet-charts';

import { TransactionPreview } from '@/components/finance/transaction-preview';

import {
  allocation,
  demoAccounts,
  demoTransactions,
  typeLabels,
  type PreviewTransaction,
  type TransactionType,
} from './demo-data';

import { financialEffect } from './preview-rules';
import { faNumber, jalaliDate, toman } from '@/lib/persian';
import type { WalletAccount } from './accounts/account-types';

type Panel =
  | 'transactions'
  | 'accounts'
  | 'assets'
  | 'reminders'
  | 'settings'
  | 'menu'
  | 'details'
  | 'budgets'
  | 'goals'
  | null;

const navGroups: {
  label: string;
  items: {
    label: string;
    icon: LucideIcon;
    panel?: Exclude<Panel, null>;
    active?: boolean;
    pending?: boolean;
  }[];
}[] = [
  {
    label: 'نمای کلی',
    items: [
      { label: 'داشبورد', icon: LayoutDashboard, active: true },
      { label: 'تراکنش‌ها', icon: ArrowLeftRight, panel: 'transactions' },
      { label: 'حساب‌های بانکی', icon: Landmark, panel: 'accounts' },
    ],
  },
  {
    label: 'دارایی و برنامه‌ریزی',
    items: [
      { label: 'دارایی‌ها و سرمایه‌گذاری', icon: Coins, panel: 'assets' },
      { label: 'بدهی‌ها و مطالبات', icon: CreditCard, panel: 'reminders' },
      { label: 'بودجه‌ها', icon: ChartNoAxesCombined, panel: 'budgets' },
      { label: 'اهداف مالی', icon: Flag, panel: 'goals' },
      { label: 'تراکنش‌های دوره‌ای', icon: Repeat2, panel: 'reminders' },
    ],
  },
  {
    label: 'مدیریت',
    items: [
      { label: 'گزارش‌ها', icon: FileChartColumn, pending: true },
      { label: 'تنظیمات', icon: Settings2, panel: 'settings' },
    ],
  },
];

const panelTitles: Record<Exclude<Panel, null>, string> = {
  transactions: 'تراکنش‌های خانواده',
  accounts: 'حساب‌های بانکی',
  assets: 'ترکیب دارایی‌های خانواده',
  reminders: 'پرداخت‌های پیش رو',
  settings: 'تنظیمات نمایش',
  menu: 'کیف پول خانواده',
  details: 'جزئیات تراکنش',
  budgets: 'بودجه آذر ماه',
  goals: 'اهداف مالی خانواده',
};

const tones: Record<TransactionType, string> = {
  income: 'bg-income-soft text-income',
  expense: 'bg-expense-soft text-expense',
  transfer: 'bg-secondary text-secondary-foreground',
  purchase: 'bg-warning-soft text-warning',
  sale: 'bg-income-soft text-income',
  debt: 'bg-expense-soft text-expense',
  receivable: 'bg-secondary text-secondary-foreground',
};

const transactionIcons: Record<TransactionType, LucideIcon> = {
  income: ArrowDownLeft,
  expense: ShoppingBag,
  transfer: ArrowLeftRight,
  purchase: Coins,
  sale: TrendingUp,
  debt: CreditCard,
  receivable: CreditCard,
};

const accountTypeLabels: Record<WalletAccount['accountType'], string> = {
  bank: 'حساب بانکی',
  cash: 'وجه نقد',
  wallet: 'کیف پول',
  other: 'سایر',
};

export function WalletDashboard({
  accounts,
}: {
  accounts: WalletAccount[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [period, setPeriod] = useState<'6m' | 'year'>('6m');
  const [month, setMonth] = useState('azar');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<PreviewTransaction | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [form, setForm] = useState(false);
  const [formType, setFormType] = useState<TransactionType>('expense');
  const [formKey, setFormKey] = useState(0);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const monthNumbers =
    month === 'azar'
      ? {
          income: '۹۲٬۰۰۰٬۰۰۰',
          expense: '۳۴٬۶۵۰٬۰۰۰',
          saving: '۵۷٬۳۵۰٬۰۰۰',
          ratio: '۶۲٫۳٪',
        }
      : {
          income: '۸۸٬۰۰۰٬۰۰۰',
          expense: '۳۹٬۲۰۰٬۰۰۰',
          saving: '۴۸٬۸۰۰٬۰۰۰',
          ratio: '۵۵٫۵٪',
        };

  const filtered = demoTransactions.filter(
    (item) =>
      (filter === 'all' || item.type === filter) &&
      `${item.description} ${item.category} ${item.actor} ${
        demoAccounts.find((account) => account.id === item.account)?.bank ?? ''
      }`.includes(search),
  );

  const selectedAccount = accounts.find(
    (item) => item.id === accountId,
  );

  function openForm(type: TransactionType = 'expense') {
    setPanel(null);
    setFormType(type);
    setFormKey((value) => value + 1);
    setForm(true);
  }

  function openPanel(next: Panel) {
    setAccountId(null);
    setPanel(next);
  }

  function openTransaction(transaction: PreviewTransaction) {
    setSelected(transaction);
    setPanel('details');
  }

  function openAccount(id: string) {
    setAccountId(id);
    setPanel('accounts');
  }

  function renderAccountList() {
    if (accounts.length === 0) {
      return (
        <div className="empty-state">
          هنوز حسابی در سیستم ثبت نشده است.
        </div>
      );
    }

    return accounts.map((account) => (
      <Button
        key={account.id}
        variant="ghost"
        className="account-button"
        onClick={() => openAccount(account.id)}
      >
        <div className="account-record w-full">
          <span className="bank-mark bank-blue">
            {(account.bankName || account.name).slice(0, 2)}
          </span>

          <div className="account-copy">
            {account.name}
            <small>
              {account.bankName || accountTypeLabels[account.accountType]}
            </small>
          </div>

          <div className="account-amount">
            {toman(Number(account.initialBalance))}
            <small>تومان</small>
          </div>

          <ChevronLeft size={15} />
        </div>
      </Button>
    ));
  }

  return (
    <div
      className={`wallet-app ${collapsed ? 'sidebar-collapsed' : ''}`}
      dir="rtl"
    >
      <aside className="wallet-sidebar" aria-label="منوی اصلی">
        <div className="wallet-brand">
          <div className="brand-mark">
            <Wallet size={24} strokeWidth={1.6} />
          </div>

          <div className="brand-copy">
            <div className="brand-name">کیف پول خانواده</div>
            <div className="brand-caption">Family Wallet</div>
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="collapse-control"
          aria-label={collapsed ? 'باز کردن منو' : 'جمع کردن منو'}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <ChevronLeft /> : <ChevronRight />}
        </Button>

        <nav>
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="sidebar-label">{group.label}</div>

              {group.items.map((item) => (
                <Button
                  key={item.label}
                  variant={
                    item.active ? 'navigationActive' : 'navigation'
                  }
                  disabled={item.pending}
                  title={
                    item.pending
                      ? 'پس از تأیید این طراحی'
                      : item.label
                  }
                  aria-current={item.active ? 'page' : undefined}
                  onClick={() =>
                    item.panel
                      ? openPanel(item.panel)
                      : setPanel(null)
                  }
                >
                  <item.icon strokeWidth={1.7} />
                  <span className="nav-copy">{item.label}</span>
                  {item.active && <span className="nav-active-dot" />}
                </Button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="family-chip">
            <div className="family-avatar">
              <Users size={17} />
            </div>

            <div className="family-copy">
              <p className="text-xs font-medium">خانواده ما</p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                یک خانواده، یک کیف پول
              </p>
            </div>
          </div>

          <Button
            variant="navigation"
            onClick={() => openPanel('settings')}
          >
            <CircleHelp strokeWidth={1.7} />
            <span className="nav-copy">درباره این پیش‌نمایش</span>
          </Button>
        </div>
      </aside>

      <div className="wallet-main">
        <header className="wallet-topbar">
          <div className="breadcrumb">
            <span className="text-muted-foreground">
              کیف پول خانواده
            </span>
            <ChevronLeft size={13} className="text-muted-foreground" />
            <span className="font-medium">داشبورد</span>
          </div>

          <div className="topbar-actions">
            <span className="demo-badge">داده‌های نمونه</span>

            <IconButton
              label="جستجوی تراکنش"
              icon={Search}
              onClick={() => openPanel('transactions')}
            />

            <IconButton
              label={dark ? 'پوسته روشن' : 'پوسته تیره'}
              icon={dark ? Sun : Moon}
              onClick={() => setDark((value) => !value)}
            />

            <div className="relative">
              <IconButton
                label="یادآوری‌ها"
                icon={Bell}
                onClick={() => openPanel('reminders')}
              />
              <span className="notification-dot" />
            </div>

            <span className="topbar-divider" />

            <div className="topbar-member text-xs">
              بهنام
              <span className="mt-1 block text-[9px] text-muted-foreground">
                عضو نمونه
              </span>
            </div>

            <div className="family-avatar">ب ر</div>
          </div>
        </header>

        <main className="wallet-content">
          <div className="page-heading">
            <div>
              <h1>نمای کلی خانواده</h1>
              <p className="page-subtitle">
                دوشنبه، ۱۶ آذر ۱۴۰۵
                <span className="mx-1">·</span>
                همه‌چیز، در یک نگاه
              </p>
            </div>

            <div className="heading-actions">
              <label className="period-select">
                <CalendarDays size={15} />
                <select
                  aria-label="ماه گزارش"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                >
                  <option value="azar">آذر ۱۴۰۵</option>
                  <option value="aban">آبان ۱۴۰۵</option>
                </select>
              </label>

              <Button onClick={() => openForm()}>
                <Plus size={16} />
                تراکنش جدید
              </Button>
            </div>
          </div>

          <section
            className="metrics-grid"
            aria-label="خلاصه مالی نمونه"
          >
            <Metric
              label="خالص دارایی خانواده"
              value="۲٬۴۸۶٬۰۰۰٬۰۰۰"
              icon={Wallet}
              featured
              change="۸٫۱٪"
              note="نسبت به ماه قبل"
            />

            <Metric
              label="موجودی حساب‌ها و نقد"
              value="۴۸۶٬۰۰۰٬۰۰۰"
              icon={Landmark}
              change="۵٫۴٪"
              note="در ۴ حساب بانکی"
            />

            <Metric
              label="ارزش سرمایه‌گذاری‌ها"
              value="۲٬۰۰۰٬۰۰۰٬۰۰۰"
              icon={ChartNoAxesCombined}
              change="۹٫۲٪"
              note="طلا، صندوق و سهام"
            />

            <Metric
              label="بدهی‌های خانواده"
              value="۱۲۰٬۰۰۰٬۰۰۰"
              icon={CreditCard}
              note="مطالبات: ۱۲۰٬۰۰۰٬۰۰۰ تومان"
            />
          </section>

          <section
            className="monthly-overview"
            aria-label="درآمد و هزینه ماه نمونه"
          >
            <span className="monthly-label">
              {month === 'azar' ? 'این ماه' : 'آبان ماه'}
            </span>

            <div className="monthly-item">
              <span className="monthly-symbol bg-income-soft text-income">
                <ArrowDownLeft size={15} />
              </span>
              <span className="text-muted-foreground">درآمد</span>
              <span className="monthly-value text-income">
                {monthNumbers.income}
              </span>
              <span className="currency">تومان</span>
            </div>

            <span className="monthly-divider" />

            <div className="monthly-item">
              <span className="monthly-symbol bg-expense-soft text-expense">
                <ArrowUpRight size={15} />
              </span>
              <span className="text-muted-foreground">هزینه</span>
              <span className="monthly-value text-expense">
                {monthNumbers.expense}
              </span>
              <span className="currency">تومان</span>
            </div>

            <span className="monthly-divider" />

            <div className="monthly-item">
              <span className="monthly-symbol bg-accent text-primary">
                <Wallet size={14} />
              </span>
              <span className="text-muted-foreground">پس‌انداز</span>
              <span className="monthly-value">
                {monthNumbers.saving}
              </span>
              <span className="currency">تومان</span>
            </div>

            <span className="savings-rate">
              نرخ پس‌انداز
              <strong className="mr-1 font-medium text-primary">
                {monthNumbers.ratio}
              </strong>
            </span>
          </section>

          <div className="analysis-band">
            <section className="trend-section">
              <div className="section-heading">
                <h2>روند خالص دارایی</h2>

                <div className="segmented" aria-label="بازه نمودار">
                  <Button
                    variant="ghost"
                    className="segment"
                    aria-pressed={period === '6m'}
                    onClick={() => setPeriod('6m')}
                  >
                    ۶ ماه
                  </Button>

                  <Button
                    variant="ghost"
                    className="segment"
                    aria-pressed={period === 'year'}
                    onClick={() => setPeriod('year')}
                  >
                    امسال
                  </Button>
                </div>
              </div>

              <div className="chart-summary">
                <strong>
                  ۲٫۴۸۶
                  <span className="currency">میلیارد تومان</span>
                </strong>

                <span className="change-positive">
                  <TrendingUp size={13} />
                  ۳۴٫۴٪ رشد در شش ماه
                </span>
              </div>

              <div className="mt-1 text-[9px] text-muted-foreground">
                میلیارد تومان
              </div>

              <NetWorthChart period={period} />

              <div className="chart-legend">
                <span className="legend-label">
                  <span className="legend-line" />
                  سال ۱۴۰۵
                </span>

                <span className="legend-label">
                  <span className="legend-line comparison" />
                  دوره مشابه سال قبل
                </span>
              </div>
            </section>

            <section className="allocation-section">
              <div className="section-heading">
                <h2>ترکیب دارایی‌ها</h2>

                <IconButton
                  icon={Ellipsis}
                  label="جزئیات دارایی‌ها"
                  onClick={() => openPanel('assets')}
                />
              </div>

              <div className="allocation-layout">
                <AllocationChart />

                <div className="allocation-legend">
                  {allocation.map((item, index) => (
                    <div className="allocation-row" key={item.name}>
                      <span
                        className={`legend-dot ${
                          [
                            'dot-gold',
                            'dot-fund',
                            'dot-cash',
                            'dot-stock',
                            'dot-receivable',
                          ][index] ?? ''
                        }`}
                      />
                      <span>{item.name}</span>
                      <strong>{item.share}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className="activity-band">
            <section className="transactions-section">
              <div className="section-heading">
                <h2>تراکنش‌های اخیر</h2>

                <Button
                  variant="link"
                  className="text-action"
                  onClick={() => openPanel('transactions')}
                >
                  همه تراکنش‌ها
                  <ArrowLeft />
                </Button>
              </div>

              <TransactionTable
                transactions={demoTransactions}
                onOpen={openTransaction}
              />
            </section>

            <section className="accounts-section">
              <div className="section-heading">
                <h2>حساب‌های بانکی</h2>

                <Button
                  variant="link"
                  className="text-action"
                  onClick={() => openPanel('accounts')}
                >
                  همه حساب‌ها
                  <ArrowLeft />
                </Button>
              </div>

              {renderAccountList()}
            </section>
          </div>

          <div className="planning-band">
            <section className="planning-section">
              <div className="section-heading">
                <h2>
                  <Target size={15} className="text-muted-foreground" />
                  بودجه ماهانه
                </h2>

                <Button
                  variant="link"
                  className="text-action"
                  onClick={() => openPanel('budgets')}
                >
                  جزئیات
                  <ChevronLeft />
                </Button>
              </div>

              <div className="planning-label">
                <span>خرید و مواد غذایی</span>
                <span className="text-muted-foreground">۷۳٪</span>
              </div>

              <div className="progress-track">
                <div className="progress-fill progress-73" />
              </div>

              <p className="planning-footnote">
                ۷٬۳۰۰٬۰۰۰ از ۱۰٬۰۰۰٬۰۰۰ تومان
              </p>
            </section>

            <section className="planning-section">
              <div className="section-heading">
                <h2>
                  <Flag size={15} className="text-muted-foreground" />
                  هدف پس‌انداز
                </h2>

                <Button
                  variant="link"
                  className="text-action"
                  onClick={() => openPanel('goals')}
                >
                  جزئیات
                  <ChevronLeft />
                </Button>
              </div>

              <div className="planning-label">
                <span>سفر خانوادگی</span>
                <span className="text-primary">۶۸٪</span>
              </div>

              <div className="progress-track">
                <div className="progress-fill progress-68" />
              </div>

              <p className="planning-footnote">
                ۳۴٬۰۰۰٬۰۰۰ از ۵۰٬۰۰۰٬۰۰۰ تومان
              </p>
            </section>

            <section className="planning-section">
              <div className="section-heading">
                <h2>
                  <CalendarDays
                    size={15}
                    className="text-muted-foreground"
                  />
                  پرداخت پیش رو
                </h2>

                <Button
                  variant="link"
                  className="text-action"
                  onClick={() => openPanel('reminders')}
                >
                  مشاهده
                  <ChevronLeft />
                </Button>
              </div>

              <div className="upcoming-item">
                <div className="date-tile">
                  ۲۰
                  <small>آذر</small>
                </div>

                <div className="flex-1 text-xs">
                  قسط وام مسکن
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    ۴ روز دیگر
                  </p>
                </div>

                <strong className="text-xs font-medium">
                  ۵٬۰۰۰٬۰۰۰
                  <span className="currency">تومان</span>
                </strong>
              </div>
            </section>
          </div>

          <footer className="wallet-footer">
            <span className="footer-security">
              <ShieldCheck size={12} />
              پیش‌نمایش طراحی · تمامی ارقام نمونه هستند
            </span>

            <span>
              قیمت دارایی‌ها نمونه است؛ اتصال به بازار انجام نشده است.
            </span>
          </footer>
        </main>
      </div>

      <nav className="mobile-nav" aria-label="منوی موبایل">
        <Button variant="ghost" aria-current="page" onClick={() => setPanel(null)}>
          <LayoutDashboard />
          داشبورد
        </Button>

        <Button
          variant="ghost"
          onClick={() => openPanel('transactions')}
        >
          <ArrowLeftRight />
          تراکنش‌ها
        </Button>

        <Button
          variant="ghost"
          onClick={() => openPanel('assets')}
        >
          <Coins />
          دارایی‌ها
        </Button>

        <Button
          variant="ghost"
          onClick={() => openPanel('menu')}
        >
          <Menu />
          بیشتر
        </Button>
      </nav>

      <TransactionPreview
        key={formKey}
        open={form}
        onOpenChange={setForm}
        initialType={formType}
      />

      <Dialog
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <DialogContent
          className={`wallet-dialog ${
            panel === 'transactions' ||
            (panel === 'accounts' && selectedAccount)
              ? 'wide-dialog'
              : ''
          }`}
          dir="rtl"
        >
          <div>
            <span className="demo-badge">
              {panel === 'accounts' ? 'اطلاعات حساب‌ها' : 'اطلاعات نمونه'}
            </span>

            <DialogTitle>
              {panel ? panelTitles[panel] : ''}
            </DialogTitle>

            <DialogDescription className="dialog-subtitle">
              {panel === 'accounts' && selectedAccount
                ? selectedAccount.name
                : panel === 'settings'
                  ? 'ظاهر دلخواه برای کیف پول خانواده'
                  : 'این اطلاعات برای بررسی طراحی هستند و سوابق واقعی خانواده نیستند.'}
            </DialogDescription>
          </div>

          {panel === 'transactions' && (
            <>
              <div className="list-toolbar">
                <label className="search-field">
                  <Search size={15} />

                  <input
                    className="form-input"
                    aria-label="جستجوی تراکنش‌ها"
                    placeholder="شرح، دسته‌بندی، بانک یا ثبت‌کننده…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>

                <select
                  className="form-input max-w-36"
                  aria-label="فیلتر نوع تراکنش"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">همه انواع</option>

                  {(Object.keys(typeLabels) as TransactionType[]).map(
                    (type) => (
                      <option key={type} value={type}>
                        {typeLabels[type]}
                      </option>
                    ),
                  )}
                </select>

                <Button
                  onClick={() => openForm()}
                  size="icon"
                  aria-label="تراکنش جدید"
                >
                  <Plus />
                </Button>
              </div>

              {filtered.length ? (
                <TransactionTable
                  transactions={filtered}
                  onOpen={openTransaction}
                />
              ) : (
                <div className="empty-state">
                  تراکنشی پیدا نشد.

                  <Button
                    variant="link"
                    className="block mx-auto"
                    onClick={() => {
                      setSearch('');
                      setFilter('all');
                    }}
                  >
                    پاک کردن فیلترها
                  </Button>
                </div>
              )}

              <p className="text-[10px] text-muted-foreground">
                {faNumber(filtered.length)} تراکنش نمونه · مبالغ به تومان
              </p>
            </>
          )}

          {panel === 'accounts' &&
            (selectedAccount ? (
              <>
                <div className="summary-row">
                  <span>موجودی اولیه</span>
                  <strong>
                    {toman(Number(selectedAccount.initialBalance))} تومان
                  </strong>
                </div>

                <div className="summary-row">
                  <span>نام بانک</span>
                  <span>{selectedAccount.bankName || 'ثبت نشده'}</span>
                </div>

                <div className="summary-row">
                  <span>نوع حساب</span>
                  <span>
                    {accountTypeLabels[selectedAccount.accountType]}
                  </span>
                </div>

                <div className="form-notice">
                  <ShieldCheck size={16} />
                  <span>
                    این حساب از دیتابیس خوانده شده است.
                    تراکنش‌های واقعی هنوز به حساب متصل نشده‌اند.
                  </span>
                </div>

                <div className="form-actions">
                  <Button
                    variant="outline"
                    onClick={() => setAccountId(null)}
                  >
                    همه حساب‌ها
                  </Button>
                </div>
              </>
            ) : (
              <>
                {renderAccountList()}

                <div className="form-notice">
                  <Users size={16} />
                  <span>
                    نام صاحب حساب فقط مشخصات حساب است؛
                    تمامی موجودی‌ها متعلق به خانواده هستند.
                  </span>
                </div>
              </>
            ))}

          {panel === 'assets' && (
            <>
              <AllocationChart />

              {allocation.map((item) => (
                <div className="summary-row" key={item.name}>
                  <span>{item.name}</span>
                  <span>
                    {toman(item.value * 1_000_000)} تومان · {item.share}
                  </span>
                </div>
              ))}

              <div className="summary-row">
                <span>سود تحقق‌یافته نمونه</span>
                <span className="text-income">۲۸٬۰۰۰٬۰۰۰ تومان</span>
              </div>

              <div className="summary-row">
                <span>سود تحقق‌نیافته نمونه</span>
                <span className="text-income">۱۸۶٬۰۰۰٬۰۰۰ تومان</span>
              </div>

              <div className="form-notice">
                <CalendarDays size={15} />
                <span>
                  ارزش‌گذاری نمونه در ۱۶ آذر ۱۴۰۵؛
                  قیمت زنده یا منبع بازار متصل نیست.
                </span>
              </div>

              <div className="form-actions">
                <Button
                  variant="outline"
                  onClick={() => openForm('sale')}
                >
                  پیش‌نمایش فروش
                </Button>

                <Button onClick={() => openForm('purchase')}>
                  <Plus />
                  پیش‌نمایش خرید
                </Button>
              </div>
            </>
          )}

          {panel === 'details' && selected && (
            <>
              <div className="preview-summary">
                <Detail label="شرح" value={selected.description} />
                <Detail label="نوع" value={typeLabels[selected.type]} />

                <Detail
                  label="مبلغ"
                  value={`${toman(selected.amount)} تومان`}
                />

                <Detail
                  label="تاریخ"
                  value={jalaliDate(selected.date)}
                />

                <Detail
                  label="حساب"
                  value={
                    demoAccounts.find(
                      (account) => account.id === selected.account,
                    )?.bank ?? ''
                  }
                />

                <Detail label="دسته‌بندی" value={selected.category} />
                <Detail label="ثبت‌کننده نمونه" value={selected.actor} />
              </div>

              <div className="form-notice">
                <ShieldCheck size={16} />
                <span>
                  {financialEffect(selected.type).description}
                </span>
              </div>

              <div className="detail-actions">
                سابقه نمونه · هیچ تغییری در سوابق مالی واقعی انجام نمی‌شود.
              </div>

              <Button
                variant="outline"
                onClick={() => setPanel('transactions')}
              >
                بازگشت به تراکنش‌ها
              </Button>
            </>
          )}

          {panel === 'reminders' && (
            <>
              <div className="summary-row">
                <span>قسط وام مسکن</span>
                <span>۵٬۰۰۰٬۰۰۰ تومان</span>
              </div>

              <Detail
                label="سررسید"
                value="۲۰ آذر ۱۴۰۵ · ۴ روز دیگر"
              />

              <Detail
                label="بدهی باقیمانده نمونه"
                value="۱۲۰٬۰۰۰٬۰۰۰ تومان"
              />

              <Detail
                label="مطالبات خانواده نمونه"
                value="۱۲۰٬۰۰۰٬۰۰۰ تومان"
              />

              <div className="form-notice">
                <Bell size={15} />
                <span>
                  این یادآوری نمونه است. هیچ پرداختی به صورت خودکار ثبت نمی‌شود.
                </span>
              </div>

              <div className="form-actions">
                <Button
                  variant="outline"
                  onClick={() => openForm('receivable')}
                >
                  پیش‌نمایش مطالبه
                </Button>

                <Button onClick={() => openForm('debt')}>
                  پیش‌نمایش بدهی
                </Button>
              </div>
            </>
          )}

          {panel === 'budgets' && (
            <>
              <Budget
                name="خرید و مواد غذایی"
                spent="۷٬۳۰۰٬۰۰۰"
                total="۱۰٬۰۰۰٬۰۰۰"
                percent="۷۳٪"
                progress="progress-73"
              />

              <Budget
                name="قبوض و خدمات"
                spent="۲٬۶۱۰٬۰۰۰"
                total="۳٬۰۰۰٬۰۰۰"
                percent="۸۷٪"
                progress="progress-87"
              />

              <div className="form-notice">
                <Target size={16} />
                <span>
                  بودجه قبوض و خدمات به سقف تعیین‌شده نزدیک شده است.
                </span>
              </div>
            </>
          )}

          {panel === 'goals' && (
            <>
              <div className="summary-row">
                <span>هدف خانواده</span>
                <strong>سفر خانوادگی</strong>
              </div>

              <Detail
                label="مبلغ هدف"
                value="۵۰٬۰۰۰٬۰۰۰ تومان"
              />

              <Detail
                label="پس‌انداز نمونه"
                value="۳۴٬۰۰۰٬۰۰۰ تومان"
              />

              <Detail
                label="زمان هدف"
                value="فروردین ۱۴۰۶"
              />

              <div className="planning-label">
                <span>پیشرفت هدف</span>
                <span className="text-primary">۶۸٪</span>
              </div>

              <div className="progress-track">
                <div className="progress-fill progress-68" />
              </div>
            </>
          )}

          {panel === 'settings' && (
            <>
              <div className="text-xs font-medium">ظاهر</div>

              <div className="segmented">
                <Button
                  variant="ghost"
                  className="segment"
                  aria-pressed={!dark}
                  onClick={() => setDark(false)}
                >
                  <Sun size={14} />
                  روشن
                </Button>

                <Button
                  variant="ghost"
                  className="segment"
                  aria-pressed={dark}
                  onClick={() => setDark(true)}
                >
                  <Moon size={14} />
                  تیره
                </Button>
              </div>

              <Detail label="زبان" value="فارسی" />
              <Detail label="واحد پول" value="تومان" />
              <Detail label="تقویم" value="هجری شمسی" />

              <div className="form-notice">
                <ShieldCheck size={16} />
                <span>
                  نسخه نمایشی طراحی: ورود اعضا، ذخیره اطلاعات،
                  قیمت‌های زنده و ورود هوشمند هنوز متصل نشده‌اند.
                </span>
              </div>
            </>
          )}

          {panel === 'menu' && (
            <nav>
              {navGroups.map((group) => (
                <div key={group.label}>
                  <p className="sidebar-label">{group.label}</p>

                  {group.items.map((item) => (
                    <Button
                      key={item.label}
                      variant={
                        item.active ? 'navigationActive' : 'navigation'
                      }
                      disabled={item.pending}
                      title={
                        item.pending
                          ? 'پس از تأیید طراحی'
                          : item.label
                      }
                      onClick={() =>
                        item.panel
                          ? openPanel(item.panel)
                          : setPanel(null)
                      }
                    >
                      <item.icon size={17} />
                      <span>{item.label}</span>
                    </Button>
                  ))}
                </div>
              ))}
            </nav>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function IconButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="icon-tooltip"
      aria-label={label}
      data-tooltip={label}
      onClick={onClick}
    >
      <Icon strokeWidth={1.6} />
    </Button>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  featured,
  change,
  note,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  featured?: boolean;
  change?: string;
  note: string;
}) {
  return (
    <article className={`metric ${featured ? 'metric-featured' : ''}`}>
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">
          <Icon size={17} strokeWidth={1.7} />
        </span>
      </div>

      <div className="metric-value">
        {value}
        <span className="currency">تومان</span>
      </div>

      <div className="metric-bottom">
        {change && (
          <span className="change-positive">
            <TrendingUp size={12} />
            {change}
          </span>
        )}
        <span>{note}</span>
      </div>
    </article>
  );
}

function TransactionTable({
  transactions,
  onOpen,
}: {
  transactions: PreviewTransaction[];
  onOpen: (transaction: PreviewTransaction) => void;
}) {
  return (
    <table className="transaction-table">
      <thead>
        <tr>
          <th>شرح تراکنش</th>
          <th>مبلغ (تومان)</th>
          <th className="transaction-type-column">نوع</th>
          <th className="transaction-account-column">حساب</th>
          <th className="transaction-date-column">تاریخ</th>
        </tr>
      </thead>

      <tbody>
        {transactions.map((transaction) => {
          const Icon = transactionIcons[transaction.type];
          const account = demoAccounts.find(
            (item) => item.id === transaction.account,
          );

          return (
            <tr key={transaction.id}>
              <td>
                <Button
                  variant="ghost"
                  className="h-auto justify-start whitespace-normal p-0 text-right"
                  onClick={() => onOpen(transaction)}
                >
                  <span className="transaction-description">
                    <span
                      className={`transaction-symbol ${tones[transaction.type]}`}
                    >
                      <Icon />
                    </span>

                    <span className="transaction-copy">
                      {transaction.description}
                      <small>
                        {transaction.category} · {transaction.actor}
                      </small>
                    </span>
                  </span>
                </Button>
              </td>

              <td>
                <span
                  className={`amount-number ${
                    transaction.type === 'income'
                      ? 'text-income'
                      : transaction.type === 'expense'
                        ? 'text-expense'
                        : ''
                  }`}
                >
                  {transaction.type === 'income'
                    ? '+'
                    : transaction.type === 'expense'
                      ? '−'
                      : ''}
                  {toman(transaction.amount)}
                </span>
              </td>

              <td className="transaction-type-column">
                <span
                  className={`transaction-type ${tones[transaction.type]}`}
                >
                  {typeLabels[transaction.type]}
                </span>
              </td>

              <td className="transaction-account-column">
                <span className="text-[10px]">{account?.bank}</span>
                <span className="block text-[9px] text-muted-foreground">
                  {account?.holder}
                </span>
              </td>

              <td className="transaction-date-column text-[10px] text-muted-foreground">
                {jalaliDate(transaction.date).replace(' ۱۴۰۵', '')}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="summary-row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Budget({
  name,
  spent,
  total,
  percent,
  progress,
}: {
  name: string;
  spent: string;
  total: string;
  percent: string;
  progress: string;
}) {
  return (
    <div className="py-2">
      <div className="planning-label">
        <span>{name}</span>
        <span>{percent}</span>
      </div>

      <div className="progress-track">
        <div className={`progress-fill ${progress}`} />
      </div>

      <p className="planning-footnote">
        {spent} از {total} تومان
      </p>
    </div>
  );
}
