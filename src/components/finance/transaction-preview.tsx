import { useState } from 'react';
import { ArrowLeft, Check, CircleCheck, Info, Pencil, ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { demoAccounts, typeLabels, type TransactionType } from '@/features/wallet/demo-data';
import { financialEffect, parseAmount, validatePreview, type TransactionDraft } from '@/features/wallet/preview-rules';
import { toman } from '@/lib/persian';

const initialDraft: TransactionDraft = { type: 'expense', description: '', amount: '', account: '', destination: '', category: 'خرید و مواد غذایی', date: '۱۴۰۵/۰۹/۱۶', asset: '', quantity: '', counterparty: '' };
export function TransactionPreview({ open, onOpenChange, initialType = 'expense' }: { open: boolean; onOpenChange: (open: boolean) => void; initialType?: TransactionType }) {
  const [draft, setDraft] = useState<TransactionDraft>({ ...initialDraft, type: initialType });
  const [step, setStep] = useState<'edit' | 'review' | 'confirmed'>('edit');
  const [error, setError] = useState<string | null>(null);
  const update = (key: keyof TransactionDraft, value: string) => { setDraft(current => ({ ...current, [key]: value })); setError(null); };
  const amount = parseAmount(draft.amount);
  const account = demoAccounts.find(item => item.id === draft.account);
  const destination = demoAccounts.find(item => item.id === draft.destination);
  const isAsset = draft.type === 'purchase' || draft.type === 'sale';
  const isDebt = draft.type === 'debt' || draft.type === 'receivable';
  const isFlow = draft.type === 'income' || draft.type === 'expense';
  function review(event: React.FormEvent) {
    event.preventDefault();
    const issue = validatePreview(draft);
    if (issue) { setError(issue); return; }
    setStep('review');
  }
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="wallet-dialog" dir="rtl">
      <div>
        <div className="demo-badge">پیش‌نمایش · بدون ذخیره مالی</div>
        <DialogTitle>{step === 'edit' ? 'تراکنش جدید' : step === 'review' ? 'بررسی تراکنش' : 'پیش‌نمایش تأیید شد'}</DialogTitle>
        <DialogDescription className="dialog-subtitle">{step === 'edit' ? 'جزئیات تراکنش خانواده را وارد کنید.' : step === 'review' ? 'قبل از تأیید، جزئیات و اثر مالی را بررسی کنید.' : 'این تراکنش فقط برای بررسی طراحی است و در حساب‌ها ثبت نشده است.'}</DialogDescription>
      </div>
      {step === 'edit' && <form onSubmit={review} className="grid gap-4">
        <div className="transaction-tabs" aria-label="نوع تراکنش">{(Object.keys(typeLabels) as TransactionType[]).map(type => <Button type="button" key={type} variant="ghost" className="segment" aria-pressed={draft.type === type} onClick={() => { setDraft(current => ({ ...current, type })); setError(null); }}>{typeLabels[type]}</Button>)}</div>
        <div className="form-grid">
          <label className="form-field full">شرح تراکنش<input className="form-input" value={draft.description} onChange={e => update('description', e.target.value)} placeholder={isAsset ? 'مثلاً خرید صندوق طلای لوتوس' : 'مثلاً خرید هفتگی خانه'} maxLength={140} /></label>
          <label className="form-field">مبلغ (تومان)<input className="form-input" inputMode="numeric" value={draft.amount} onChange={e => update('amount', e.target.value)} placeholder="۰" /></label>
          <label className="form-field">تاریخ شمسی<input className="form-input" value={draft.date} onChange={e => update('date', e.target.value)} placeholder="۱۴۰۵/۰۹/۱۶" /></label>
          <label className={`form-field ${draft.type === 'transfer' || isFlow ? '' : 'full'}`}>{draft.type === 'transfer' ? 'حساب مبدأ' : 'حساب بانکی'}<select className="form-input" value={draft.account} onChange={e => update('account', e.target.value)}><option value="">انتخاب حساب</option>{demoAccounts.map(item => <option key={item.id} value={item.id}>{item.bank} — {item.holder}</option>)}</select></label>
          {draft.type === 'transfer' && <label className="form-field">حساب مقصد<select className="form-input" value={draft.destination} onChange={e => update('destination', e.target.value)}><option value="">انتخاب حساب مقصد</option>{demoAccounts.map(item => <option key={item.id} value={item.id}>{item.bank} — {item.holder}</option>)}</select></label>}
          {isFlow && <label className="form-field">دسته‌بندی<select className="form-input" value={draft.category} onChange={e => update('category', e.target.value)}>{['خرید و مواد غذایی', 'حقوق و دستمزد', 'قبوض و خدمات', 'خانه و مسکن', 'حمل‌ونقل', 'سلامت', 'سایر'].map(category => <option key={category}>{category}</option>)}</select></label>}
          {isAsset && <><label className="form-field">دارایی<input className="form-input" value={draft.asset} onChange={e => update('asset', e.target.value)} placeholder="نام طلا، صندوق یا سهام" /></label><label className="form-field">مقدار / تعداد<input className="form-input" value={draft.quantity} onChange={e => update('quantity', e.target.value)} placeholder="مثلاً ۱۰ واحد" /></label></>}
          {isDebt && <label className="form-field full">طرف حساب<input className="form-input" value={draft.counterparty} onChange={e => update('counterparty', e.target.value)} placeholder="نام شخص یا سازمان" /></label>}
        </div>
        <div className="form-notice"><Info size={15} /><span>{financialEffect(draft.type).description}</span></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>انصراف</Button><Button type="submit">بررسی تراکنش<ArrowLeft size={15} /></Button></div>
      </form>}
      {step === 'review' && <>
        <div className="preview-summary">
          <Summary label="نوع تراکنش" value={typeLabels[draft.type]} />
          <Summary label="شرح" value={draft.description} />
          <Summary label="مبلغ" value={`${toman(amount ?? 0)} تومان`} />
          <Summary label="تاریخ شمسی" value={draft.date} />
          <Summary label={draft.type === 'transfer' ? 'حساب مبدأ' : 'حساب'} value={`${account?.bank ?? ''} — ${account?.holder ?? ''}`} />
          {draft.type === 'transfer' && <Summary label="حساب مقصد" value={`${destination?.bank ?? ''} — ${destination?.holder ?? ''}`} />}
          {isFlow && <Summary label="دسته‌بندی" value={draft.category} />}
          {isAsset && <><Summary label="دارایی" value={draft.asset} /><Summary label="مقدار" value={draft.quantity} /></>}
          {isDebt && <Summary label="طرف حساب" value={draft.counterparty} />}
          <Summary label="ثبت‌کننده نمونه" value="بهنام" />
        </div>
        <div className="form-notice"><ArrowLeftRight size={16} /><span>{financialEffect(draft.type).description}</span></div>
        <div className="form-actions"><Button variant="outline" onClick={() => setStep('edit')}><Pencil size={14} />ویرایش</Button><Button onClick={() => setStep('confirmed')}><Check size={15} />تأیید پیش‌نمایش</Button></div>
      </>}
      {step === 'confirmed' && <><div className="preview-success"><CircleCheck className="mb-2" size={28} /><strong>{draft.description}</strong><p>{toman(amount ?? 0)} تومان · {typeLabels[draft.type]}</p><p className="mt-2">هیچ موجودی یا سابقه مالی تغییر نکرده است.</p></div><div className="form-actions"><Button variant="outline" onClick={() => { setStep('edit'); setDraft({ ...initialDraft, type: initialType }); }}>پیش‌نمایش جدید</Button><Button onClick={() => onOpenChange(false)}>تمام</Button></div></>}
    </DialogContent>
  </Dialog>;
}
function Summary({ label, value }: { label: string; value: string }) { return <div className="summary-row"><span>{label}</span><span>{value}</span></div>; }
