import { PersianDatePicker } from "@/components/ui/persian-date-picker";
import { useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Landmark, Plus, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { faNumber, jalaliDate, toman } from "@/lib/persian";
import type { WalletSnapshot } from "./ledger/ledger.server";

import {
  archiveWalletAccountFn,
  createLedgerTransactionFn,
  createWalletAccountFn,
  updateWalletAccountFn,
} from "./ledger/ledger.functions";

type AccountType = "bank" | "cash" | "wallet" | "other";
type TransactionType = "income" | "expense" | "transfer";
const accountTypeLabels: Record<AccountType, string> = {
  bank: "حساب بانکی",
  cash: "وجه نقد",
  wallet: "کیف پول",
  other: "سایر",
};
const transactionLabels: Record<TransactionType, string> = {
  income: "درآمد",
  expense: "هزینه",
  transfer: "انتقال",
};
const money = (value: number | string) => `${toman(Number(value) || 0)} تومان`;
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };

export function WorkingDashboard({ snapshot }: { snapshot: WalletSnapshot }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"account" | "transaction" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [accountDraft, setAccountDraft] = useState({
    name: "", bankName: "", accountType: "bank" as AccountType, initialBalance: "0",
  });
  const [transactionDraft, setTransactionDraft] = useState({
    type: "expense" as TransactionType, amount: "", fromAccountId: "", toAccountId: "",
    description: "", category: "", performedBy: "", transactionDate: today(),
  });

  const filteredTransactions = useMemo(() => snapshot.transactions.filter((item) => {
    const text = `${item.description ?? ""} ${item.actor ?? ""} ${item.category ?? ""} ${item.fromAccountName ?? ""} ${item.toAccountName ?? ""}`;
    return text.toLocaleLowerCase().includes(query.toLocaleLowerCase());
  }), [snapshot.transactions, query]);

  async function refresh() {
    await router.invalidate();
  }

  function openAccountEditor(account?: WalletSnapshot["accounts"][number]) {
    setError("");
    setEditingAccountId(account?.id ?? null);
    setAccountDraft(account ? { name: account.name, bankName: account.bankName ?? "", accountType: account.accountType as AccountType, initialBalance: account.initialBalance } : { name: "", bankName: "", accountType: "bank", initialBalance: "0" });
    setDialog("account");
  }

  async function saveAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editingAccountId) {
        await updateWalletAccountFn({ data: { id: editingAccountId, name: accountDraft.name, bankName: accountDraft.bankName, accountType: accountDraft.accountType } });
      } else {
        const initialBalance = accountDraft.initialBalance.replace(/[٬,\\s]/g, "").replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
        await createWalletAccountFn({ data: { ...accountDraft, initialBalance } });
      }
      setDialog(null);
      setEditingAccountId(null);
      setAccountDraft({ name: "", bankName: "", accountType: "bank", initialBalance: "0" });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره حساب انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function saveTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const amount = transactionDraft.amount.replace(/[٬,\s]/g, "").replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
      await createLedgerTransactionFn({
        data: {
          ...transactionDraft,
          amount,
          fromAccountId: transactionDraft.type === "income" ? null : transactionDraft.fromAccountId || null,
          toAccountId: transactionDraft.type === "expense" ? null : transactionDraft.toAccountId || null,
        },
      });
      setDialog(null);
      setTransactionDraft({ type: "expense", amount: "", fromAccountId: "", toAccountId: "", description: "", category: "", performedBy: "", transactionDate: today() });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت تراکنش انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function archiveAccount(id: string) {
    if (!window.confirm("این حساب از فهرست حساب‌های فعال خارج شود؟ سوابق قبلی آن حفظ می‌شود.")) return;
    setBusy(true);
    setError("");
    try {
      await archiveWalletAccountFn({ data: { id } });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "غیرفعال‌سازی حساب انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  const accounts = snapshot.accounts;
  return (
    <main dir="rtl" className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 px-4 py-6 text-foreground md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">مدیریت مالی مشترک خانواده</p>
            <h1 className="mt-1 text-2xl font-bold md:text-3xl">کیف پول خانواده</h1>
            <p className="mt-2 text-sm text-muted-foreground">اطلاعات این صفحه از حساب‌ها و تراکنش‌های ذخیره‌شده در پایگاه داده خوانده می‌شود.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => openAccountEditor()}><Plus className="ml-2 h-4 w-4" />حساب جدید</Button>
            <Button variant="outline" onClick={() => { setError(""); setDialog("transaction"); }} disabled={accounts.length === 0}><ArrowLeftRight className="ml-2 h-4 w-4" />ثبت تراکنش</Button>
          </div>
        </header>

        {error && !dialog ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p> : null}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric icon={<Wallet className="h-5 w-5" />} label="موجودی کل حساب‌ها" value={money(snapshot.totals.balance)} />
          <Metric icon={<ArrowDownLeft className="h-5 w-5" />} label="درآمد ماه جاری" value={money(snapshot.totals.income)} />
          <Metric icon={<ArrowUpRight className="h-5 w-5" />} label="هزینه ماه جاری" value={money(snapshot.totals.expense)} />
          <Metric icon={<ArrowLeftRight className="h-5 w-5" />} label="خالص جریان ماه" value={money(snapshot.totals.netFlow)} />
        </section>

        <section className="rounded-2xl border border-white/10 bg-card/75 p-4 shadow-xl shadow-primary/5 backdrop-blur-xl md:p-6">
          <div className="mb-4"><h2 className="text-lg font-semibold">روند شش‌ماهه درآمد و هزینه</h2><p className="text-sm text-muted-foreground">بر اساس تراکنش‌های واقعی ثبت‌شده؛ انتقال بین حساب‌ها در این نمودار محاسبه نمی‌شود.</p></div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snapshot.trend} margin={{ top: 8, right: 8, left: 8, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} width={52} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(value: number) => faNumber(Math.round(value / 1000000)) + "م"} />
                <Tooltip formatter={(value) => money(Number(value))} />
                <Bar dataKey="income" name="درآمد" fill="var(--primary)" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expense" name="هزینه" fill="var(--chart-comparison)" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-card/75 p-4 shadow-xl shadow-primary/5 backdrop-blur-xl md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold">حساب‌های فعال</h2><p className="text-sm text-muted-foreground">موجودی هر حساب با احتساب تراکنش‌های ثبت‌شده محاسبه می‌شود.</p></div>
            <span className="rounded-full bg-muted px-3 py-1 text-sm">{faNumber(accounts.length)} حساب</span>
          </div>
          {accounts.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center">
              <Landmark className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="font-medium">هنوز حسابی ثبت نکرده‌ای.</p>
              <p className="mt-1 text-sm text-muted-foreground">اولین حساب بانکی یا وجه نقد خانواده را اضافه کن.</p>
              <Button className="mt-4" onClick={() => openAccountEditor()}><Plus className="ml-2 h-4 w-4" />افزودن اولین حساب</Button>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {accounts.map((account) => (
                <article key={account.id} className="rounded-xl border border-white/10 bg-background/55 p-4 backdrop-blur-md">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2"><span className="rounded-lg bg-primary/10 p-2 text-primary"><Landmark className="h-5 w-5" /></span><div><h3 className="font-semibold">{account.name}</h3><p className="text-xs text-muted-foreground">{account.bankName || accountTypeLabels[account.accountType as AccountType]}</p></div></div>
                    <div className="flex gap-3"><button className="text-xs text-primary hover:underline" onClick={() => openAccountEditor(account)}>ویرایش</button><button className="text-xs text-muted-foreground hover:text-destructive" onClick={() => void archiveAccount(account.id)} disabled={busy}>غیرفعال‌سازی</button></div>
                  </div>
                  <p className="mt-5 text-xl font-bold tabular-nums">{money(account.balance)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">موجودی اولیه: {money(account.initialBalance)}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-card/75 p-4 shadow-xl shadow-primary/5 backdrop-blur-xl md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold">تراکنش‌های اخیر</h2><p className="text-sm text-muted-foreground">۱۰۰ تراکنش آخر ثبت‌شده در دفتر مالی</p></div>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو در تراکنش‌ها..." className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring sm:w-64" />
          </div>
          {filteredTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center"><p className="font-medium">هنوز تراکنشی ثبت نشده است.</p><p className="mt-1 text-sm text-muted-foreground">پس از ثبت اولین درآمد، هزینه یا انتقال، سوابق اینجا نمایش داده می‌شود.</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-right text-sm">
                <thead><tr className="border-b text-muted-foreground"><th className="p-3 font-medium">تاریخ</th><th className="p-3 font-medium">شرح</th><th className="p-3 font-medium">نوع</th><th className="p-3 font-medium">حساب</th><th className="p-3 font-medium">ثبت‌کننده</th><th className="p-3 text-left font-medium">مبلغ</th></tr></thead>
                <tbody>
                  {filteredTransactions.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="p-3 whitespace-nowrap">{jalaliDate(item.transactionDate)}</td>
                      <td className="p-3">{item.description || "—"}{item.category ? <span className="mr-2 text-xs text-muted-foreground">· {item.category}</span> : null}</td>
                      <td className="p-3"><span className="rounded-full bg-muted px-2 py-1 text-xs">{transactionLabels[item.type as TransactionType] ?? item.type}</span></td>
                      <td className="p-3">{item.type === "transfer" ? `${item.fromAccountName ?? "—"} ← ${item.toAccountName ?? "—"}` : item.type === "income" ? item.toAccountName ?? "—" : item.fromAccountName ?? "—"}</td>
                      <td className="p-3">{item.actor || "—"}</td>
                      <td className="p-3 text-left font-semibold tabular-nums">{money(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Dialog open={dialog === "account"} onOpenChange={(open) => { if (!open) setDialog(null); }}>
        <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogTitle>{editingAccountId ? "ویرایش حساب" : "افزودن حساب جدید"}</DialogTitle>
          <DialogDescription>{editingAccountId ? "مشخصات نمایشی حساب را ویرایش کن. موجودی اولیه برای حفظ سوابق تغییر نمی‌کند." : "اطلاعات حساب و موجودی اولیه را وارد کن. موجودی اولیه نقطه شروع محاسبات این حساب است."}</DialogDescription>
          <form onSubmit={saveAccount} className="mt-4 grid gap-3">
            <Field label="نام نمایشی حساب"><input required minLength={2} maxLength={150} value={accountDraft.name} onChange={(e) => setAccountDraft({ ...accountDraft, name: e.target.value })} placeholder="مثلاً بانک سامان بهنام" className="field" /></Field>
            <Field label="نام بانک (اختیاری)"><input maxLength={100} value={accountDraft.bankName} onChange={(e) => setAccountDraft({ ...accountDraft, bankName: e.target.value })} placeholder="مثلاً بانک سامان" className="field" /></Field>
            <Field label="نوع حساب"><select value={accountDraft.accountType} onChange={(e) => setAccountDraft({ ...accountDraft, accountType: e.target.value as AccountType })} className="field"><option value="bank">حساب بانکی</option><option value="cash">وجه نقد</option><option value="wallet">کیف پول</option><option value="other">سایر</option></select></Field>
            {!editingAccountId ? <Field label="موجودی اولیه (تومان)"><input required inputMode="decimal" value={accountDraft.initialBalance} onChange={(e) => setAccountDraft({ ...accountDraft, initialBalance: e.target.value })} className="field" placeholder="مثلاً 25000000" /></Field> : <p className="text-xs text-muted-foreground">موجودی اولیه تغییر نمی‌کند تا سوابق مالی و محاسبات قبلی دست‌نخورده بماند.</p>}
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" disabled={busy}>{busy ? "در حال ذخیره..." : editingAccountId ? "ذخیره تغییرات" : "ذخیره حساب"}</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "transaction"} onOpenChange={(open) => { if (!open) setDialog(null); }}>
        <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogTitle>ثبت تراکنش جدید</DialogTitle>
          <DialogDescription>ثبت درآمد، هزینه یا انتقال. انتقال بین حساب‌ها درآمد یا هزینه محسوب نمی‌شود.</DialogDescription>
          <form onSubmit={saveTransaction} className="mt-4 grid gap-3">
            <Field label="نوع تراکنش"><select value={transactionDraft.type} onChange={(e) => setTransactionDraft({ ...transactionDraft, type: e.target.value as TransactionType, fromAccountId: "", toAccountId: "" })} className="field"><option value="expense">هزینه</option><option value="income">درآمد</option><option value="transfer">انتقال بین حساب‌ها</option></select></Field>
            <Field label="مبلغ (تومان)"><input required inputMode="decimal" value={transactionDraft.amount} onChange={(e) => setTransactionDraft({ ...transactionDraft, amount: e.target.value })} placeholder="مثلاً 760000" className="field" /></Field>
            {transactionDraft.type !== "income" ? <Field label={transactionDraft.type === "transfer" ? "حساب مبدأ" : "پرداخت از حساب"}><select required value={transactionDraft.fromAccountId} onChange={(e) => setTransactionDraft({ ...transactionDraft, fromAccountId: e.target.value })} className="field"><option value="">انتخاب حساب</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field> : null}
            {transactionDraft.type !== "expense" ? <Field label={transactionDraft.type === "transfer" ? "حساب مقصد" : "واریز به حساب"}><select required value={transactionDraft.toAccountId} onChange={(e) => setTransactionDraft({ ...transactionDraft, toAccountId: e.target.value })} className="field"><option value="">انتخاب حساب</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field> : null}
            {transactionDraft.type !== "transfer" ? <Field label="دسته‌بندی (اختیاری)"><input value={transactionDraft.category} onChange={(e) => setTransactionDraft({ ...transactionDraft, category: e.target.value })} placeholder={transactionDraft.type === "expense" ? "مثلاً خرید و مواد غذایی" : "مثلاً حقوق"} className="field" /></Field> : null}
            <Field label="شرح تراکنش"><input value={transactionDraft.description} onChange={(e) => setTransactionDraft({ ...transactionDraft, description: e.target.value })} placeholder="مثلاً خرید هفتگی خانه" className="field" /></Field>
            <Field label="ثبت‌کننده"><input required minLength={2} value={transactionDraft.performedBy} onChange={(e) => setTransactionDraft({ ...transactionDraft, performedBy: e.target.value })} placeholder="مثلاً بهنام یا مهتیه" className="field" /></Field>
            <Field label="تاریخ"><PersianDatePicker value={transactionDraft.transactionDate} onChange={value => setTransactionDraft({ ...transactionDraft, transactionDate: value })} required /></Field>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" disabled={busy}>{busy ? "در حال ثبت..." : "ثبت نهایی تراکنش"}</Button>
          </form>
        </DialogContent>
      </Dialog>
      <style>{`.field{height:42px;width:100%;border:1px solid var(--border);border-radius:9px;background:var(--background);padding:0 12px;font:inherit;font-size:14px;outline:none}.field:focus{box-shadow:0 0 0 2px var(--ring)}`}</style>
    </main>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <article className="rounded-2xl border bg-card p-4 shadow-sm"><div className="flex items-center gap-2 text-sm text-muted-foreground">{icon}<span>{label}</span></div><p className="mt-3 text-xl font-bold tabular-nums md:text-2xl">{value}</p></article>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}{children}</label>;
}
</Field>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" disabled={busy}>{busy ? "در حال ثبت..." : "ثبت نهایی تراکنش"}</Button>
          </form>
        </DialogContent>
      </Dialog>
      <style>{`.field{height:42px;width:100%;border:1px solid var(--border);border-radius:9px;background:var(--background);padding:0 12px;font:inherit;font-size:14px;outline:none}.field:focus{box-shadow:0 0 0 2px var(--ring)}`}</style>
    </main>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <article className="rounded-2xl border bg-card p-4 shadow-sm"><div className="flex items-center gap-2 text-sm text-muted-foreground">{icon}<span>{label}</span></div><p className="mt-3 text-xl font-bold tabular-nums md:text-2xl">{value}</p></article>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}{children}</label>;
}
