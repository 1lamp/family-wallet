import { PersianDatePicker } from "@/components/ui/persian-date-picker";
import { useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import {
  Activity, ArrowDownLeft, ArrowLeft, ArrowLeftRight, ArrowUpRight, Bell,
  CalendarDays, ChartNoAxesCombined, ChevronLeft, ChevronRight,
  Coins, CreditCard, FileChartColumn, Flag, Landmark, LayoutDashboard, Menu,
  Moon, Plus, Repeat2, Search, Settings2, ShieldCheck, ShoppingBag, Sun,
  Target, Users, Wallet, type LucideIcon,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { CategoriesPanel } from "./categories-panel";
import { MembersPanel } from "./members-panel";
import { PriceSourcesPanel } from "./price-sources-panel";
import { logoutFn } from "@/features/auth/auth.functions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { faNumber, jalaliDate, toman } from "@/lib/persian";
import type { WalletSnapshot } from "./ledger/ledger.server";
import { detectIranianBank } from "./accounts/bank-directory";
import { AssetsDebtsPanel } from "./assets-debts-panel";
import { savePortfolioTradeSettingsFn } from "./assets-debts.functions";
import { PlanningPanel } from "./planning-panel";
import { ReportsPanel } from "./reports-panel";
import type { getAssetsDebtsSnapshot } from "./assets-debts.server";

type PortfolioSnapshot = Awaited<ReturnType<typeof getAssetsDebtsSnapshot>>;
import {
  archiveWalletAccountFn, createLedgerTransactionFn, createWalletAccountFn,
  updateWalletAccountFn, getWalletAccountIdentifiersFn,
} from "./ledger/ledger.functions";

type Panel = "transactions" | "accounts" | "assets" | "reminders" | "settings" | "menu" | "budgets" | "goals" | "recurring" | "reports" | null;
type AccountType = "bank" | "cash";
type TransactionType = "income" | "expense" | "transfer";
const accountTypeLabels: Record<AccountType, string> = { bank: "حساب بانکی", cash: "کیف پول نقدی" };
const transactionLabels: Record<TransactionType, string> = { income: "درآمد", expense: "هزینه", transfer: "انتقال" };
const navGroups: { label: string; items: { label: string; icon: LucideIcon; panel?: Exclude<Panel, null>; active?: boolean }[] }[] = [
  { label: "نمای کلی", items: [
    { label: "داشبورد", icon: LayoutDashboard, active: true },
    { label: "تراکنش‌ها", icon: ArrowLeftRight, panel: "transactions" },
    { label: "حساب‌ها", icon: Landmark, panel: "accounts" },
  ]},
  { label: "دارایی و برنامه‌ریزی", items: [
    { label: "دارایی‌ها و سرمایه‌گذاری", icon: Coins, panel: "assets" },
    { label: "بدهی‌ها و مطالبات", icon: CreditCard, panel: "reminders" },
    { label: "بودجه‌ها", icon: ChartNoAxesCombined, panel: "budgets" },
    { label: "اهداف مالی", icon: Flag, panel: "goals" },
    { label: "تراکنش‌های دوره‌ای", icon: Repeat2, panel: "recurring" },
  ]},
  { label: "مدیریت", items: [
    { label: "گزارش‌ها", icon: FileChartColumn, panel: "reports" },
  ]},
];
const panelTitles: Record<Exclude<Panel, null>, string> = {
  transactions: "تراکنش‌های خانواده", accounts: "حساب‌ها",
  assets: "دارایی‌ها و سرمایه‌گذاری", reminders: "بدهی‌ها و پرداخت‌های پیش رو",
  settings: "تنظیمات", menu: "منوی کیف پول خانواده",
  budgets: "بودجه‌های خانواده", goals: "اهداف مالی خانواده", recurring: "هزینه‌های تکرارشونده", reports: "گزارش‌ها و تحلیل مالی",
};
const money = (value: number | string) => toman(Number(value) || 0);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const toEnglishDigits = (value: string) => value.replace(/[٬,\s]/g, "").replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

type PlanningSnapshot = Awaited<ReturnType<typeof import("./planning.server").getPlanningSnapshot>>;
type ReportsSnapshot = Awaited<ReturnType<typeof import("./reports.server").getFinancialReports>>;
export function WalletDashboard({ snapshot, portfolio, planning, reports, categories, user }: { snapshot: WalletSnapshot; portfolio: PortfolioSnapshot; planning: PlanningSnapshot; reports: ReportsSnapshot; categories: {id:string;name:string;type:"income"|"expense";isActive:boolean}[]; user:{id:string;name:string;username:string;role:"admin"|"member"} }) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [settingsSection, setSettingsSection] = useState<"categories"|"members"|"commissions"|"prices"|null>(null);
  const [dark, setDark] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [transactionPage, setTransactionPage] = useState(1);
  const [accountDialog, setAccountDialog] = useState(false);
  const [transactionDialog, setTransactionDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revealDialog, setRevealDialog] = useState(false);
  const [revealedDetails, setRevealedDetails] = useState<{cardNumber:string|null;iban:string|null;accountNumber:string|null}|null>(null);
  const [accountDraft, setAccountDraft] = useState({ name: "", bankName: "", isBrokerage: false, initialBalance: "0", ownerMemberId: "", cardNumber: "", iban: "", accountNumber: "", paymentPriority: "1" });
  const [txDraft, setTxDraft] = useState({ type: "expense" as TransactionType, amount: "", fromAccountId: "", toAccountId: "", description: "", categoryId: "", transactionDate: today(), isBankTransfer: false, feeAmount: "" });
  const accounts = snapshot.accounts;
  const filtered = useMemo(() => snapshot.transactions.filter(t => {
    const kindOk = filter === "all" || t.type === filter;
    const text = `${t.description ?? ""} ${t.category ?? ""} ${t.actor ?? ""} ${t.fromAccountName ?? ""} ${t.toAccountName ?? ""}`;
    return kindOk && text.toLocaleLowerCase().includes(search.toLocaleLowerCase());
  }), [snapshot.transactions, filter, search]);
  const transactionPageSize = 20;
  const transactionPageCount = Math.max(1, Math.ceil(filtered.length / transactionPageSize));
  const pagedTransactions = filtered.slice((transactionPage - 1) * transactionPageSize, transactionPage * transactionPageSize);
  const monthlySaving = snapshot.totals.income - snapshot.totals.expense;
  const savingRate = snapshot.totals.income > 0 ? Math.round(monthlySaving / snapshot.totals.income * 100) : 0;

  async function refresh() { await router.invalidate(); }
  function openAccount(account?: WalletSnapshot["accounts"][number]) {
    setError(""); setEditingId(account?.id ?? null);
    setAccountDraft(account
      ? { name: account.name, bankName: account.bankName ?? "", isBrokerage: account.isBrokerage, initialBalance: account.initialBalance, ownerMemberId: account.ownerMemberId ?? "", cardNumber: "", iban: "", accountNumber: "", paymentPriority: String(account.paymentPriority ?? 1) }
      : { name: "", bankName: "", isBrokerage: false, initialBalance: "0", ownerMemberId: user.id, cardNumber: "", iban: "", accountNumber: "", paymentPriority: "1" });
    setAccountDialog(true);
  }
  async function saveAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (editingId) await updateWalletAccountFn({ data: { id: editingId, name: accountDraft.name, bankName: accountDraft.bankName, isBrokerage: accountDraft.isBrokerage, ownerMemberId: accountDraft.ownerMemberId || null, cardNumber: accountDraft.cardNumber, iban: accountDraft.iban, accountNumber: accountDraft.accountNumber, paymentPriority: Number(accountDraft.paymentPriority) } });
      else await createWalletAccountFn({ data: { ...accountDraft, initialBalance: toEnglishDigits(accountDraft.initialBalance), ownerMemberId: accountDraft.ownerMemberId || null, paymentPriority: Number(accountDraft.paymentPriority) } });
      setAccountDialog(false); setEditingId(null); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "ذخیره حساب انجام نشد."); }
    finally { setBusy(false); }
  }
  function openTransaction(type: TransactionType) { setError(""); setTxDraft({ type, amount: "", fromAccountId: "", toAccountId: "", description: "", categoryId: "", transactionDate: today(), isBankTransfer: false, feeAmount: "" }); setTransactionDialog(true); }
  async function saveTransaction(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await createLedgerTransactionFn({ data: {
        ...txDraft, amount: toEnglishDigits(txDraft.amount), feeAmount: txDraft.type === "expense" && txDraft.isBankTransfer ? toEnglishDigits(txDraft.feeAmount || "0") : "0",
        fromAccountId: txDraft.type === "income" ? null : txDraft.fromAccountId || null,
        toAccountId: txDraft.type === "expense" ? null : txDraft.toAccountId || null,
        categoryId: txDraft.type === "transfer" ? null : txDraft.categoryId || null,
      }});
      setTransactionDialog(false);
      setTxDraft({ type: "expense", amount: "", fromAccountId: "", toAccountId: "", description: "", categoryId: "", transactionDate: today(), isBankTransfer: false, feeAmount: "" });
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "ثبت تراکنش انجام نشد."); }
    finally { setBusy(false); }
  }
  async function revealAccountDetails(id: string) {
    setBusy(true); setError("");
    try { setRevealedDetails(await getWalletAccountIdentifiersFn({ data: { id } })); setRevealDialog(true); }
    catch (e) { setError(e instanceof Error ? e.message : "نمایش اطلاعات حساب انجام نشد."); }
    finally { setBusy(false); }
  }
  async function archiveAccount(id: string) {
    if (!window.confirm("این حساب غیرفعال شود؟ سوابق قبلی آن حفظ می‌شود.")) return;
    setBusy(true); setError("");
    try { await archiveWalletAccountFn({ data: { id } }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "غیرفعال‌سازی حساب انجام نشد."); }
    finally { setBusy(false); }
  }
  function openPanel(next: Panel) { setPanel(next); setError(""); }

  return <div className={`wallet-app ${collapsed ? "sidebar-collapsed" : ""}`} dir="rtl">
    <aside className="wallet-sidebar" aria-label="منوی اصلی">
      <div className="wallet-brand"><div className="brand-mark"><Wallet size={24} strokeWidth={1.6}/></div><div className="brand-copy"><div className="brand-name">کیف پول خانواده</div><div className="brand-caption">Family Wallet</div></div></div>
      <Button variant="ghost" size="icon" className="collapse-control" aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronLeft/> : <ChevronRight/>}</Button>
      <nav>{navGroups.map(group => <div key={group.label}><div className="sidebar-label">{group.label}</div>{group.items.map(item => <Button key={item.label} variant={item.active ? "navigationActive" : "navigation"} className="wallet-navigation" onClick={() => openPanel(item.panel ?? null)} aria-current={item.active ? "page" : undefined}><item.icon strokeWidth={1.7}/><span className="nav-copy">{item.label}</span>{item.active && <span className="nav-active-dot"/>}</Button>)}</div>)}</nav>
    </aside>

    <div className="wallet-main">
      <header className="wallet-topbar"><div className="breadcrumb"><span className="text-muted-foreground">کیف پول خانواده</span><ChevronLeft size={13} className="text-muted-foreground"/><span className="font-medium">داشبورد</span></div>
        <div className="topbar-actions"><IconButton label="جستجوی تراکنش" icon={Search} onClick={() => openPanel("transactions")}/><IconButton label={dark ? "پوسته روشن" : "پوسته تیره"} icon={dark ? Sun : Moon} onClick={() => { const next = !dark; setDark(next); document.documentElement.classList.toggle("dark", next); }}/><IconButton label="یادآوری‌ها" icon={Bell} onClick={() => openPanel("reminders")}/><IconButton label="تنظیمات" icon={Settings2} onClick={() => openPanel("settings")}/><span className="topbar-divider"/><div className="topbar-member text-xs">{user.name}<span className="mt-1 block text-[9px] text-muted-foreground">{user.role==="admin"?"مدیر خانواده":"عضو خانواده"}</span></div><IconButton label="خروج از حساب" icon={ShieldCheck} onClick={async()=>{await logoutFn();window.location.assign("/login");}}/><div className="family-avatar"><Users size={16}/></div></div>
      </header>

      <main className="wallet-content">
        <div className="page-heading"><div><h1>نمای کلی خانواده</h1><p className="page-subtitle">گزارش بر اساس اطلاعات ثبت‌شده در دفتر مالی · مبالغ به تومان</p></div><div className="heading-actions"><Button className="transaction-action-income" onClick={() => openTransaction("income")} disabled={accounts.length === 0}><Plus size={16}/>ثبت درآمد</Button><Button className="transaction-action-expense" variant="outline" onClick={() => openTransaction("expense")} disabled={accounts.length === 0}><Plus size={16}/>ثبت هزینه</Button></div></div>
        {error && !accountDialog && !transactionDialog && <p className="form-error mb-3" role="alert">{error}</p>}

        <section className="metrics-grid" aria-label="خلاصه مالی واقعی">
          <Metric label="موجودی کل حساب‌ها" value={money(snapshot.totals.balance)} icon={Wallet} featured note={`${faNumber(accounts.length)} حساب فعال`}/>
          <Metric label="درآمد ماه جاری" value={money(snapshot.totals.income)} icon={ArrowDownLeft} note="از تراکنش‌های ثبت‌شده"/>
          <Metric label="هزینه ماه جاری" value={money(snapshot.totals.expense)} icon={ArrowUpRight} note="بدون احتساب انتقال‌ها"/>
          <Metric label="خالص جریان ماه" value={money(snapshot.totals.netFlow)} icon={Activity} note="درآمد منهای هزینه"/>
        </section>

        <section className="monthly-overview" aria-label="جریان مالی ماه جاری"><span className="monthly-label">این ماه</span><div className="monthly-item"><span className="monthly-symbol bg-income-soft text-income"><ArrowDownLeft size={15}/></span><span className="text-muted-foreground">درآمد</span><strong className="monthly-value text-income">{money(snapshot.totals.income)}</strong><span className="currency">تومان</span></div><span className="monthly-divider"/><div className="monthly-item"><span className="monthly-symbol bg-expense-soft text-expense"><ArrowUpRight size={15}/></span><span className="text-muted-foreground">هزینه</span><strong className="monthly-value text-expense">{money(snapshot.totals.expense)}</strong><span className="currency">تومان</span></div><span className="monthly-divider"/><div className="monthly-item"><span className="monthly-symbol bg-accent text-primary"><Wallet size={14}/></span><span className="text-muted-foreground">پس‌انداز</span><strong className="monthly-value">{money(monthlySaving)}</strong><span className="currency">تومان</span></div><span className="savings-rate">نرخ پس‌انداز <strong className="mr-1 font-medium text-primary">{faNumber(savingRate)}٪</strong></span></section>

        <div className="analysis-band">
          <section className="trend-section"><div className="section-heading"><h2>روند شش‌ماهه درآمد و هزینه</h2><span className="text-[10px] text-muted-foreground">داده‌های ثبت‌شده</span></div>
            {snapshot.trend.some(t => t.income || t.expense) ? <div className="trend-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={snapshot.trend} margin={{top:10,right:10,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill:"var(--muted-foreground)",fontSize:10}}/><YAxis axisLine={false} tickLine={false} width={44} tickFormatter={v => faNumber(Math.round(Number(v)/1000000))+"م"} tick={{fill:"var(--muted-foreground)",fontSize:10}}/><Tooltip formatter={(v) => `${money(Number(v))} تومان`}/><Bar dataKey="income" name="درآمد" fill="var(--income)" radius={[4,4,0,0]}/><Bar dataKey="expense" name="هزینه" fill="var(--expense)" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div> : <div className="empty-state">پس از ثبت درآمد یا هزینه، روند شش‌ماهه در این نمودار نمایش داده می‌شود.</div>}
          </section>
          <section className="allocation-section"><div className="section-heading"><h2>ترکیب دارایی‌ها</h2><Button variant="link" className="text-action" onClick={() => openPanel("assets")}>مدیریت دارایی‌ها<ArrowLeft/></Button></div>{portfolio.assets.length ? <div className="grid gap-3">{portfolio.assets.slice(0,4).map(asset => <div key={asset.id} className="account-record"><span className="bank-mark bank-blue"><Coins size={15}/></span><div className="account-copy">{asset.name}<small>{faNumber(asset.quantity)} {asset.unit} · میانگین خرید {money(asset.averageCost)}</small></div><div className="account-amount">{money(asset.currentValue)}<small>تومان</small></div></div>)}<p className="text-[10px] text-muted-foreground">ارزش‌گذاری بر اساس آخرین قیمت ثبت‌شده؛ در نبود قیمت روز از بهای تمام‌شده استفاده می‌شود.</p></div> : <div className="empty-state"><Coins size={26} className="mx-auto mb-2"/><p>هنوز دارایی سرمایه‌گذاری ثبت نشده است.</p><Button className="mt-3" onClick={() => openPanel("assets")}>افزودن دارایی</Button></div>}</section>
        </div>

        <div className="activity-band">
          <section className="transactions-section"><div className="section-heading"><h2>تراکنش‌های اخیر</h2><Button variant="link" className="text-action" onClick={() => openPanel("transactions")}>همه تراکنش‌ها<ArrowLeft/></Button></div><TransactionTable transactions={snapshot.transactions.slice(0,5)} onOpen={() => openPanel("transactions")}/></section>
          <section className="accounts-section"><div className="section-heading"><h2>حساب‌ها</h2><Button variant="link" className="text-action" onClick={() => openPanel("accounts")}>همه حساب‌ها<ArrowLeft/></Button></div>{accounts.length ? accounts.slice(0,4).map(a => <div className="account-record" key={a.id}><span className="bank-mark bank-blue">{(a.bankName || a.name).slice(0,2)}</span><div className="account-copy">{a.name}<small>{a.isBrokerage ? (a.bankName ? `حساب کارگزاری · ${a.bankName}` : "حساب کارگزاری") : a.accountType === "cash" ? "کیف پول نقدی" : a.bankName || accountTypeLabels[a.accountType as AccountType]}{a.ownerName ? ` · به نام ${a.ownerName}` : ""}{a.cardLast4 ? ` · کارت ••••${a.cardLast4}` : ""}{a.ibanLast4 ? ` · شبا ••••${a.ibanLast4}` : ""}{a.accountType !== "cash" ? ` · اولویت ${faNumber(a.paymentPriority)}` : ""}</small></div><div className="account-amount">{money(a.balance)}<small>تومان</small></div></div>) : <div className="empty-state">هنوز حسابی ثبت نشده است.<Button className="mt-3" onClick={() => openAccount()}><Plus size={14}/>افزودن حساب</Button></div>}</section>
        </div>

        <div className="planning-band"><section className="planning-section"><div className="section-heading"><h2><Target size={15}/>بودجه ماهانه</h2><Button variant="link" className="text-action" onClick={() => openPanel("budgets")}>مدیریت<ArrowLeft/></Button></div>{planning.budgets.filter(item=>item.month===planning.month).length ? planning.budgets.filter(item=>item.month===planning.month).slice(0,2).map(item=><div key={item.id} className="account-record"><span className="bank-mark bank-blue"><Target size={14}/></span><div className="account-copy">{item.categoryName}<small>{money(item.spent)} از {money(item.amount)} تومان</small></div><div className="account-amount">{faNumber(Math.round(Number(item.amount)>0?item.spent/Number(item.amount)*100:0))}٪</div></div>) : <div className="empty-state">هنوز بودجه‌ای برای این ماه تعریف نشده است.</div>}</section><section className="planning-section"><div className="section-heading"><h2><Flag size={15}/>هدف پس‌انداز</h2><Button variant="link" className="text-action" onClick={() => openPanel("goals")}>مدیریت<ArrowLeft/></Button></div>{planning.goals.length ? planning.goals.slice(0,2).map(item=><div key={item.id} className="account-record"><span className="bank-mark bank-blue"><Flag size={14}/></span><div className="account-copy">{item.title}<small>{money(item.currentAmount)} از {money(item.targetAmount)} تومان</small></div><div className="account-amount">{faNumber(Math.round(item.progress))}٪</div></div>) : <div className="empty-state">هنوز هدف پس‌اندازی تعریف نشده است.</div>}</section><section className="planning-section"><div className="section-heading"><h2><CalendarDays size={15}/>پرداخت پیش رو</h2><Button variant="link" className="text-action" onClick={() => openPanel("reminders")}>مشاهده<ArrowLeft/></Button></div>{portfolio.debts.flatMap(debt => debt.installments.filter(item => item.status !== "paid").map(item => ({...item, debtTitle: debt.title, debtType: debt.type}))).sort((a,b) => a.dueDate.localeCompare(b.dueDate)).slice(0,2).map(item => <div key={item.id} className="account-record"><span className="bank-mark bank-blue"><CalendarDays size={14}/></span><div className="account-copy">{item.debtTitle}<small>{item.debtType === "payable" ? "قسط بدهی" : "وصول طلب"} · {jalaliDate(item.dueDate)}</small></div><div className="account-amount">{money(item.amount)}<small>تومان</small></div></div>)}{portfolio.debts.every(debt => debt.installments.every(item => item.status === "paid")) && <div className="empty-state">قسط سررسیدداری ثبت نشده است.</div>}</section></div>
        <footer className="wallet-footer"><span className="footer-security"><ShieldCheck size={12}/>اطلاعات مالی از پایگاه داده خوانده می‌شود.</span><span>خرید و فروش دارایی و تسویه بدهی در موجودی حساب‌ها اعمال می‌شود، نه در درآمد و هزینه مصرفی.</span></footer>
      </main>
    </div>

    <nav className="mobile-nav" aria-label="منوی موبایل"><Button variant="ghost" aria-current="page" onClick={() => setPanel(null)}><LayoutDashboard/>داشبورد</Button><Button variant="ghost" onClick={() => openPanel("transactions")}><ArrowLeftRight/>تراکنش‌ها</Button><Button variant="ghost" onClick={() => openPanel("accounts")}><Landmark/>حساب‌ها</Button><Button variant="ghost" onClick={() => openPanel("menu")}><Menu/>بیشتر</Button></nav>

    <Dialog open={panel !== null} onOpenChange={open => {if(!open)setPanel(null);}}>
      <DialogContent className={`wallet-dialog wallet-panel-dialog ${panel === "transactions" || panel === "reports" || panel === "accounts" || panel === "budgets" || panel === "goals" || panel === "recurring" ? "wide-dialog" : panel === "menu" ? "mobile-menu-dialog" : ""}`} dir="rtl">
        <div><DialogTitle>{panel ? panelTitles[panel] : ""}</DialogTitle><DialogDescription className="dialog-subtitle">{panel === "accounts" ? "حساب‌های فعال خانواده؛ موجودی بر اساس مانده اولیه و تراکنش‌ها محاسبه می‌شود." : panel === "transactions" ? "سوابق واقعی ثبت‌شده در پایگاه داده." : panel === "reports" ? "تحلیل درآمد، هزینه، گردش حساب، سرمایه‌گذاری، دارایی خالص و جستجوی پیشرفته." : panel === "budgets" ? "بودجه‌های ماه جاری در برابر هزینه‌های واقعی ثبت‌شده." : panel === "goals" ? "پیشرفت اهداف پس‌انداز خانواده." : panel === "recurring" ? "پرداخت‌های برنامه‌ریزی‌شده؛ ثبت پرداخت، یک هزینه واقعی در دفتر مالی ایجاد می‌کند." : "این بخش هنوز به دفتر مالی متصل نشده است."}</DialogDescription></div>

        {panel === "accounts" && <><div className="form-actions"><Button onClick={() => openAccount()}><Plus size={15}/>افزودن حساب جدید</Button><Button variant="outline" onClick={() => openTransaction("transfer")} disabled={accounts.length < 2}><ArrowLeftRight size={15}/>انتقال بین حساب‌ها</Button></div>{accounts.length ? accounts.map(a => <div className="account-record" key={a.id}><span className="bank-mark bank-blue"><Landmark size={15}/></span><div className="account-copy">{a.name}<small>{a.isBrokerage ? (a.bankName ? `حساب کارگزاری · ${a.bankName}` : "حساب کارگزاری") : a.accountType === "cash" ? "کیف پول نقدی" : a.bankName || accountTypeLabels[a.accountType as AccountType]}{a.ownerName ? ` · ${a.ownerName}` : ""}{a.cardLast4 ? ` · کارت ••••${a.cardLast4}` : ""}{a.ibanLast4 ? ` · شبا ••••${a.ibanLast4}` : ""} · اولویت {faNumber(a.paymentPriority)}</small></div><div className="account-amount">{money(a.balance)}<small>تومان</small></div><div className="flex gap-2"><Button variant="ghost" size="sm" onClick={() => void revealAccountDetails(a.id)} disabled={busy}>دفترچه شماره‌ها</Button><Button variant="ghost" size="sm" onClick={() => openAccount(a)} disabled={a.accountType === "cash"}>ویرایش</Button><Button variant="ghost" size="sm" onClick={() => void archiveAccount(a.id)} disabled={busy || (a.accountType === "cash" && a.name === "کیف پول نقدی")}>غیرفعال‌سازی</Button></div></div>) : <div className="empty-state">حسابی ثبت نشده است.</div>}</>}
        {panel === "reports" && <ReportsPanel initial={reports} accounts={accounts}/>} {panel === "transactions" && <><div className="transaction-toolbar"><label className="search-field transaction-search-field"><Search size={15}/><input className="form-input" placeholder="شرح، دسته‌بندی، حساب یا ثبت‌کننده…" value={search} onChange={e => {setSearch(e.target.value);setTransactionPage(1);}}/></label><select className="form-input transaction-filter" value={filter} onChange={e => {setFilter(e.target.value);setTransactionPage(1);}}><option value="all">همه انواع</option><option value="income">درآمد</option><option value="expense">هزینه</option><option value="transfer">انتقال‌ها</option></select><Button className="transaction-action-income" onClick={() => openTransaction("income")} disabled={!accounts.length}><Plus size={15}/>ثبت درآمد</Button><Button className="transaction-action-expense" variant="outline" onClick={() => openTransaction("expense")} disabled={!accounts.length}><Plus size={15}/>ثبت هزینه</Button></div><TransactionTable transactions={pagedTransactions} onOpen={() => {}}/><div className="transaction-list-footer"><p className="text-[10px] text-muted-foreground">{faNumber(filtered.length)} تراکنش · نمایش {faNumber(pagedTransactions.length)} مورد در این صفحه</p><div className="transaction-pagination"><Button type="button" size="sm" variant="outline" disabled={transactionPage<=1} onClick={()=>setTransactionPage(page=>Math.max(1,page-1))}>صفحه قبل</Button><span>صفحه {faNumber(transactionPage)} از {faNumber(transactionPageCount)}</span><Button type="button" size="sm" variant="outline" disabled={transactionPage>=transactionPageCount} onClick={()=>setTransactionPage(page=>Math.min(transactionPageCount,page+1))}>صفحه بعد</Button></div></div></>}
        {(panel === "assets" || panel === "reminders") && <AssetsDebtsPanel portfolio={portfolio} accounts={accounts} onRefresh={refresh} section={panel === "assets" ? "assets" : "debts"}/>} {(panel === "budgets" || panel === "goals" || panel === "recurring") && <PlanningPanel planning={planning} accounts={accounts} categories={categories} onRefresh={refresh} section={panel === "budgets" ? "budgets" : panel === "goals" ? "goals" : "recurring"}/>} {panel === "settings" && <div className="grid gap-4">
          {!settingsSection ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {user.role === "admin" && <>
              <button type="button" onClick={()=>setSettingsSection("categories")} className="rounded-xl border p-4 text-right hover:border-primary/60 transition-colors"><strong className="block">مدیریت دسته‌بندی تراکنش‌ها</strong><span className="mt-1 block text-xs text-muted-foreground">تعریف و ویرایش دسته‌های درآمد و هزینه</span></button>
              <button type="button" onClick={()=>setSettingsSection("members")} className="rounded-xl border p-4 text-right hover:border-primary/60 transition-colors"><strong className="block">حساب‌های اعضای خانواده</strong><span className="mt-1 block text-xs text-muted-foreground">مدیریت اعضا و دسترسی‌های خانواده</span></button>
              <button type="button" onClick={()=>setSettingsSection("commissions")} className="rounded-xl border p-4 text-right hover:border-primary/60 transition-colors"><strong className="block">نرخ کارمزد معاملات بورسی</strong><span className="mt-1 block text-xs text-muted-foreground">تنظیم کارمزد خرید و فروش سهام و صندوق</span></button>
            </>}
            <button type="button" onClick={()=>setSettingsSection("prices")} className="rounded-xl border p-4 text-right hover:border-primary/60 transition-colors"><strong className="block">منابع قیمت آنلاین</strong><span className="mt-1 block text-xs text-muted-foreground">مدیریت Iran Market، TSETMC و منابع سفارشی</span></button>
          </div> : <>
            <button type="button" onClick={()=>setSettingsSection(null)} className="text-sm text-primary text-right w-fit">← بازگشت به تنظیمات</button>
            {settingsSection === "categories" && user.role === "admin" && <CategoriesPanel/>}
            {settingsSection === "members" && user.role === "admin" && <><p className="text-xs text-muted-foreground">مدیریت اعضا و دسترسی‌های خانواده. حساب‌های بانکی و کیف پول نقدی از بخش «حساب‌ها» مدیریت می‌شوند.</p><MembersPanel/></>}
            {settingsSection === "commissions" && user.role === "admin" && <PortfolioCommissionSettings initialRates={portfolio.commissionSettings}/>}
            {settingsSection === "prices" && <PriceSourcesPanel assets={portfolio.assets.map(a=>({id:a.id,name:a.name,type:a.type,purity:a.purity}))} onRefresh={refresh}/>}
          </>}
        </div>}{panel === "menu" && <nav className="mobile-menu-list" aria-label="همه بخش‌های کیف پول">{navGroups.flatMap(group => group.items).map(item => <Button key={item.label} variant={item.active ? "navigationActive" : "navigation"} className="wallet-navigation" onClick={() => openPanel(item.panel ?? null)}><item.icon strokeWidth={1.7}/><span>{item.label}</span></Button>)}</nav>}

      </DialogContent>
    </Dialog>

    <Dialog open={accountDialog} onOpenChange={setAccountDialog}><DialogContent className="wallet-dialog" dir="rtl"><DialogTitle>{editingId ? "ویرایش حساب" : "افزودن حساب جدید"}</DialogTitle><DialogDescription className="dialog-subtitle">حساب متعلق به خانواده است؛ نام ثبت‌کننده تراکنش‌ها جداگانه ذخیره می‌شود.</DialogDescription><form onSubmit={saveAccount} className="grid gap-3">
      <Field label="نام نمایشی حساب"><input className="form-input" required minLength={2} maxLength={150} value={accountDraft.name} onChange={e=>setAccountDraft({...accountDraft,name:e.target.value})} placeholder="مثلاً جت کارت"/></Field>
      <label className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="checkbox" checked={accountDraft.isBrokerage} onChange={e=>setAccountDraft({...accountDraft,isBrokerage:e.target.checked,ownerMemberId:e.target.checked && !accountDraft.bankName && !accountDraft.cardNumber && !accountDraft.iban && !accountDraft.accountNumber ? "" : e.target.checked ? accountDraft.ownerMemberId : user.id})}/>این حساب مربوط به کارگزاری است</label>
      <Field label="شماره کارت"><input className="form-input" inputMode="numeric" value={accountDraft.cardNumber} placeholder={editingId && snapshot.accounts.find(a=>a.id===editingId)?.cardLast4 ? `ثبت‌شده •••• ${snapshot.accounts.find(a=>a.id===editingId)?.cardLast4}` : "۱۶ رقم شماره کارت"} onChange={e=>{const cardNumber=e.target.value;const detected=detectIranianBank(cardNumber,accountDraft.iban);setAccountDraft({...accountDraft,cardNumber,...(detected.bankName?{bankName:detected.bankName}:{})});}}/></Field>
      <Field label="شماره شبا"><input className="form-input" dir="ltr" value={accountDraft.iban} placeholder={editingId && snapshot.accounts.find(a=>a.id===editingId)?.ibanLast4 ? `ثبت‌شده •••• ${snapshot.accounts.find(a=>a.id===editingId)?.ibanLast4}` : "IR یا ارقام شماره شبا"} onChange={e=>{const iban=e.target.value;const detected=detectIranianBank(accountDraft.cardNumber,iban);setAccountDraft({...accountDraft,iban,...(detected.bankName?{bankName:detected.bankName}:{})});}}/></Field>
      <Field label="شماره حساب"><input className="form-input" value={accountDraft.accountNumber} placeholder={editingId && snapshot.accounts.find(a=>a.id===editingId)?.accountNumberLast4 ? `ثبت‌شده •••• ${snapshot.accounts.find(a=>a.id===editingId)?.accountNumberLast4}` : "شماره حساب بانکی"} onChange={e=>setAccountDraft({...accountDraft,accountNumber:e.target.value})}/></Field>
      {(() => { const existing = snapshot.accounts.find(a => a.id === editingId); const hasBankDetails = Boolean(accountDraft.cardNumber || accountDraft.iban || accountDraft.accountNumber || existing?.cardLast4 || existing?.ibanLast4 || existing?.accountNumberLast4); const label = accountDraft.isBrokerage && !hasBankDetails ? "نام کارگزاری" : "نام بانک"; return <Field label={label}><input className="form-input" required maxLength={100} value={accountDraft.bankName} onChange={e=>setAccountDraft({...accountDraft,bankName:e.target.value})} placeholder={accountDraft.isBrokerage && !hasBankDetails ? "مثلاً مفید، آگاه و…" : "مثلاً بانک ملی، بانک سامان و…"}/></Field>; })()}
      <Field label="به نامِ کدام عضو خانواده؟"><select className="form-input" required={!accountDraft.isBrokerage} value={accountDraft.ownerMemberId} onChange={e=>setAccountDraft({...accountDraft,ownerMemberId:e.target.value})}><option value="">انتخاب صاحب حساب</option>{snapshot.members.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></Field>
      <Field label="اولویت پرداخت (عدد کمتر = نمایش بالاتر)"><input className="form-input" type="number" min="1" max="99" required value={accountDraft.paymentPriority} onChange={e=>setAccountDraft({...accountDraft,paymentPriority:e.target.value})}/></Field>
      
      {!editingId && <Field label="موجودی اولیه (تومان)"><input className="form-input" required inputMode="numeric" value={accountDraft.initialBalance} onChange={e=>setAccountDraft({...accountDraft,initialBalance:e.target.value})}/></Field>}
      <p className="text-[11px] text-muted-foreground">شماره‌های کامل به‌صورت رمزگذاری‌شده ذخیره می‌شوند و در فهرست حساب‌ها فقط چهار رقم پایانی نمایش داده می‌شود. تشخیص بانک بر اساس شماره کارت یا شبا انجام می‌شود؛ شماره حساب به‌تنهایی معیار قابل‌اتکایی برای تشخیص بانک نیست.</p>
      {error && <p className="form-error">{error}</p>}<div className="form-actions"><Button type="button" variant="outline" onClick={()=>setAccountDialog(false)}>انصراف</Button><Button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره حساب"}</Button></div></form></DialogContent></Dialog>

    <Dialog open={revealDialog} onOpenChange={setRevealDialog}><DialogContent className="wallet-dialog" dir="rtl"><DialogTitle>اطلاعات دفترچه حساب</DialogTitle><DialogDescription className="dialog-subtitle">این اطلاعات از نسخه رمزگذاری‌شده پایگاه داده و فقط به درخواست شما نمایش داده شده‌اند.</DialogDescription><div className="grid gap-3">{([["شماره کارت",revealedDetails?.cardNumber],["شماره شبا",revealedDetails?.iban],["شماره حساب",revealedDetails?.accountNumber]] as const).map(([label,value])=><Field key={label} label={label}><input className="form-input" readOnly dir="ltr" value={value ?? "ثبت نشده است"}/></Field>)}</div><div className="form-actions"><Button onClick={()=>setRevealDialog(false)}>بستن</Button></div></DialogContent></Dialog>

    <Dialog open={transactionDialog} onOpenChange={setTransactionDialog}><DialogContent className="wallet-dialog" dir="rtl"><DialogTitle>{txDraft.type === "income" ? "ثبت درآمد" : txDraft.type === "expense" ? "ثبت هزینه" : "انتقال بین حساب‌ها"}</DialogTitle><DialogDescription className="dialog-subtitle">{txDraft.type === "transfer" ? "مبلغ از حساب مبدأ کسر و به حساب مقصد اضافه می‌شود؛ انتقال در درآمد و هزینه محاسبه نمی‌شود." : txDraft.type === "expense" ? "در صورت پرداخت کارت‌به‌کارت یا انتقال بانکی، گزینه کارمزد را فعال کنید." : "درآمد به حساب انتخاب‌شده واریز می‌شود."}</DialogDescription><form onSubmit={saveTransaction} className="grid gap-3"><Field label={txDraft.type === "expense" ? "مبلغ هزینه (بدون کارمزد)" : "مبلغ (تومان)"}><input className="form-input" required inputMode="numeric" value={txDraft.amount} onChange={e=>setTxDraft({...txDraft,amount:e.target.value})} placeholder="مثلاً 760000"/></Field>{txDraft.type !== "income" && <><Field label={txDraft.type === "transfer" ? "حساب مبدأ" : "پرداخت از حساب"}><select className="form-input" required value={txDraft.fromAccountId} onChange={e=>setTxDraft({...txDraft,fromAccountId:e.target.value})}><option value="">انتخاب حساب</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>{txDraft.type === "expense" && <div className="grid gap-2 rounded-xl border p-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={txDraft.isBankTransfer} onChange={e=>setTxDraft({...txDraft,isBankTransfer:e.target.checked,feeAmount:e.target.checked?txDraft.feeAmount:""})}/>انتقال بانکی</label>{txDraft.isBankTransfer && <Field label="مبلغ کارمزد (تومان)"><input className="form-input" inputMode="numeric" value={txDraft.feeAmount} onChange={e=>setTxDraft({...txDraft,feeAmount:e.target.value})} placeholder="در صورت نداشتن کارمزد، صفر"/></Field>}<p className="text-xs text-muted-foreground">کارمزد به‌عنوان یک هزینه جداگانه در دفتر مالی ثبت و از همین حساب کسر می‌شود.</p></div>}</>}{txDraft.type !== "expense" && <Field label={txDraft.type === "transfer" ? "حساب مقصد" : "واریز به حساب"}><select className="form-input" required value={txDraft.toAccountId} onChange={e=>setTxDraft({...txDraft,toAccountId:e.target.value})}><option value="">انتخاب حساب</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}{txDraft.type !== "transfer" && <Field label="دسته‌بندی"><select className="form-input" required value={txDraft.categoryId} onChange={e=>setTxDraft({...txDraft,categoryId:e.target.value})}><option value="">انتخاب دسته‌بندی</option>{categories.filter(c=>c.isActive&&c.type===txDraft.type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}<Field label="شرح تراکنش"><input className="form-input" value={txDraft.description} onChange={e=>setTxDraft({...txDraft,description:e.target.value})} placeholder="شرح اختیاری"/></Field><p className="text-xs text-muted-foreground">ثبت‌کننده: {user.name} (به‌صورت خودکار)</p><Field label="تاریخ"><PersianDatePicker value={txDraft.transactionDate} onChange={value =>setTxDraft({...txDraft,transactionDate:value})} required /></Field>{error && <p className="form-error">{error}</p>}<div className="form-actions"><Button type="button" variant="outline" onClick={()=>setTransactionDialog(false)}>انصراف</Button><Button type="submit" disabled={busy}>{busy ? "در حال ثبت…" : txDraft.type === "income" ? "ثبت درآمد" : txDraft.type === "expense" ? "ثبت هزینه" : "ثبت انتقال"}</Button></div></form></DialogContent></Dialog>
  </div>;
}

function IconButton({label,icon:Icon,onClick}:{label:string;icon:LucideIcon;onClick:()=>void}) {
  return <Button variant="ghost" size="icon" className="icon-tooltip" aria-label={label} data-tooltip={label} onClick={onClick}><Icon strokeWidth={1.6}/></Button>;
}
function Metric({label,value,icon:Icon,featured,note}:{label:string;value:string;icon:LucideIcon;featured?:boolean;note:string}) {
  return <article className={`metric ${featured ? "metric-featured" : ""}`}><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} strokeWidth={1.7}/></span></div><div className="metric-value">{value}<span className="currency">تومان</span></div><div className="metric-bottom"><span>{note}</span></div></article>;
}
function TransactionTable({transactions,onOpen}:{transactions:WalletSnapshot["transactions"];onOpen:(id:string)=>void}) {
  if (!transactions.length) return <div className="empty-state">هنوز تراکنشی ثبت نشده است. پس از ثبت اولین درآمد، هزینه یا انتقال، سوابق اینجا نمایش داده می‌شود.</div>;
  return <div className="overflow-x-auto"><table className="transaction-table"><thead><tr><th>شرح تراکنش</th><th>مبلغ (تومان)</th><th>نوع</th><th>حساب</th><th>تاریخ</th></tr></thead><tbody>{transactions.map(t=><tr key={t.id}><td><button className="transaction-description text-right" onClick={()=>onOpen(t.id)}><span className={`transaction-symbol ${t.type === "income" ? "bg-income-soft text-income" : t.type === "expense" ? "bg-expense-soft text-expense" : "bg-secondary text-secondary-foreground"}`}>{t.type === "income" ? <ArrowDownLeft/> : t.type === "expense" ? <ShoppingBag/> : <ArrowLeftRight/>}</span><span className="transaction-copy">{t.description || "بدون شرح"}<small>{t.category || "بدون دسته‌بندی"} · {t.actor || "ثبت‌کننده نامشخص"}</small></span></button></td><td><span className={`amount-number ${t.type === "income" ? "text-income" : t.type === "expense" ? "text-expense" : ""}`}>{t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}{money(t.amount)}</span></td><td><span className="transaction-type">{transactionLabels[t.type as TransactionType] ?? t.type}</span></td><td>{t.type === "transfer" ? `${t.fromAccountName ?? "—"} ← ${t.toAccountName ?? "—"}` : t.type === "income" ? t.toAccountName ?? "—" : t.fromAccountName ?? "—"}</td><td className="text-[10px] text-muted-foreground">{jalaliDate(t.transactionDate)}</td></tr>)}</tbody></table></div>;
}

function PortfolioCommissionSettings({ initialRates }: { initialRates: PortfolioSnapshot["commissionSettings"] }) {
  const [rates, setRates] = useState({
    stockRoundTripFeeRate: String(initialRates.stockRoundTripFeeRate),
    fundEquityRoundTripFeeRate: String(initialRates.fundEquityRoundTripFeeRate),
    fundMixedRoundTripFeeRate: String(initialRates.fundMixedRoundTripFeeRate),
    fundGoldRoundTripFeeRate: String(initialRates.fundGoldRoundTripFeeRate),
    fundFixedIncomeRoundTripFeeRate: String(initialRates.fundFixedIncomeRoundTripFeeRate),
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      const normalized = Object.fromEntries(Object.entries(rates).map(([key, value]) => [key, toEnglishDigits(value)])) as typeof rates;
      const result = await savePortfolioTradeSettingsFn({ data: normalized });
      setRates({
        stockRoundTripFeeRate: String(result.stockRoundTripFeeRate),
        fundEquityRoundTripFeeRate: String(result.fundEquityRoundTripFeeRate),
        fundMixedRoundTripFeeRate: String(result.fundMixedRoundTripFeeRate),
        fundGoldRoundTripFeeRate: String(result.fundGoldRoundTripFeeRate),
        fundFixedIncomeRoundTripFeeRate: String(result.fundFixedIncomeRoundTripFeeRate),
      });
      setMessage("نرخ‌های کارمزد ذخیره شد.");
    } catch (e) { setError(e instanceof Error ? e.message : "ذخیره نرخ‌ها انجام نشد."); }
    finally { setBusy(false); }
  }
  const rateField = (key: keyof typeof rates, label: string) => <Field label={label}>
    <input className="form-input" required type="text" inputMode="decimal" value={rates[key]} onChange={e=>setRates({...rates,[key]:e.target.value})}/>
  </Field>;
  return <section className="rounded-xl border p-4 grid gap-3">
    <div><h3 className="font-semibold">نرخ کل کارمزد رفت‌وبرگشت معاملات</h3><p className="text-xs text-muted-foreground mt-1">این نرخ مجموع کارمزد خرید و فروش است. کل آن هنگام خرید به بهای تمام‌شده اضافه و از همان ابتدا در سود و زیان لحاظ می‌شود؛ هنگام فروش دوباره کسر نمی‌شود. مقادیر بر اساس درصد هستند.</p></div>
    <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {rateField("stockRoundTripFeeRate","سهام · مجموع خرید و فروش (%)")}
      {rateField("fundEquityRoundTripFeeRate","صندوق ETF سهامی (%)")}
      {rateField("fundMixedRoundTripFeeRate","صندوق ETF مختلط (%)")}
      {rateField("fundGoldRoundTripFeeRate","صندوق طلا و کالایی (%)")}
      {rateField("fundFixedIncomeRoundTripFeeRate","صندوق درآمد ثابت (%)")}
      <div className="sm:col-span-2 flex flex-wrap items-center gap-3"><Button type="submit" disabled={busy}>{busy ? "در حال ذخیره..." : "ذخیره نرخ کارمزد"}</Button>{message&&<span className="text-sm text-income">{message}</span>}{error&&<span className="text-sm text-expense">{error}</span>}</div>
    </form>
  </section>;
}

function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="form-field">{label}{children}</label>;
}
