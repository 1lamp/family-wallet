import { PersianDatePicker } from "@/components/ui/persian-date-picker";
import { useState } from "react";
import { Flag, Plus, Repeat2, Target, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { faNumber, jalaliDate, toman } from "@/lib/persian";
import type { WalletSnapshot } from "./ledger/ledger.server";
import { archiveRecurringExpenseFn, contributeToGoalFn, createRecurringExpenseFn, createSavingsGoalFn, payRecurringExpenseFn, saveBudgetFn } from "./planning.functions";


type Planning = Awaited<ReturnType<typeof import("./planning.server").getPlanningSnapshot>>;
type Account = WalletSnapshot["accounts"][number];
type Category = {id:string;name:string;type:"income"|"expense";isActive:boolean};
const money=(value:number|string)=>toman(Number(value)||0);
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const clean=(value:string)=>value.replace(/[٬,\s]/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export function PlanningPanel({planning,accounts,categories,onRefresh,section="all"}:{planning:Planning;accounts:Account[];categories:Category[];onRefresh:()=>Promise<void>;section?:"all"|"budgets"|"goals"|"recurring"}) {
 const [budget,setBudget]=useState({categoryId:"",month:planning.month,amount:""});
 const [goal,setGoal]=useState({title:"",targetAmount:"",currentAmount:"0",targetDate:""});
 const [recurring,setRecurring]=useState({title:"",amount:"",accountId:accounts[0]?.id??"",categoryId:"",frequency:"monthly" as "monthly"|"weekly"|"yearly",nextDueDate:today()});
 const [contributions,setContributions]=useState<Record<string,string>>({});
 const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
 async function run(action:()=>Promise<unknown>){setBusy(true);setError("");try{await action();await onRefresh();}catch(e){setError(e instanceof Error?e.message:"عملیات انجام نشد.");}finally{setBusy(false);}}
 const showBudgets=section==="all"||section==="budgets", showGoals=section==="all"||section==="goals", showRecurring=section==="all"||section==="recurring";
 return <div className="grid gap-6">{error&&<p className="form-error" role="alert">{error}</p>}
 {showBudgets&&<section className="grid gap-3"><div className="flex items-center justify-between"><h3 className="font-semibold flex items-center gap-2"><Target size={17}/>بودجه ماهانه دسته‌بندی‌ها</h3><span className="text-xs text-muted-foreground">{planning.month}</span></div>
 <form className="grid gap-2 rounded-xl border p-3 md:grid-cols-4" onSubmit={e=>{e.preventDefault();void run(()=>saveBudgetFn({data:{...budget,amount:clean(budget.amount)}}));setBudget({...budget,categoryId:"",amount:""});}}>
 <Field label="دسته‌بندی هزینه"><select className="form-input" required value={budget.categoryId} onChange={e=>setBudget({...budget,categoryId:e.target.value})}><option value="">انتخاب دسته‌بندی</option>{categories.filter(c=>c.type==="expense"&&c.isActive).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
 <Field label="ماه"><input className="form-input" type="month" required value={budget.month} onChange={e=>setBudget({...budget,month:e.target.value})}/></Field>
 <Field label="سقف بودجه (تومان)"><input className="form-input" required inputMode="numeric" value={budget.amount} onChange={e=>setBudget({...budget,amount:e.target.value})}/></Field>
 <div className="flex items-end"><Button className="w-full" type="submit" disabled={busy}><Plus size={14}/>ثبت بودجه</Button></div></form>
 {planning.budgets.filter(item=>item.month===budget.month).length?planning.budgets.filter(item=>item.month===budget.month).map(item=><article key={item.id} className="rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><div><strong>{item.categoryName}</strong><p className="mt-1 text-xs text-muted-foreground">{item.month}</p></div><span className="text-sm">{money(item.spent)} از {money(item.amount)} تومان</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:String(Math.min(100,item.spent/Number(item.amount)*100))+"%"}}/></div><p className={"mt-2 text-xs "+(item.remaining<0?"text-expense":"text-muted-foreground")}>{item.remaining>=0?"مانده بودجه: "+money(item.remaining)+" تومان":"بیش از بودجه: "+money(Math.abs(item.remaining))+" تومان"}</p></article>):<Empty>برای این ماه هنوز بودجه‌ای تعریف نشده است.</Empty>}</section>}
 {showGoals&&<section className="grid gap-3"><h3 className="font-semibold flex items-center gap-2"><Flag size={17}/>اهداف پس‌انداز</h3>
 <form className="grid gap-2 rounded-xl border p-3 md:grid-cols-2" onSubmit={e=>{e.preventDefault();void run(()=>createSavingsGoalFn({data:{...goal,targetAmount:clean(goal.targetAmount),currentAmount:clean(goal.currentAmount)}}));setGoal({title:"",targetAmount:"",currentAmount:"0",targetDate:""});}}>
 <Field label="عنوان هدف"><input className="form-input" required minLength={2} value={goal.title} onChange={e=>setGoal({...goal,title:e.target.value})} placeholder="مثلاً خرید خودرو"/></Field>
 <Field label="مبلغ هدف (تومان)"><input className="form-input" required inputMode="numeric" value={goal.targetAmount} onChange={e=>setGoal({...goal,targetAmount:e.target.value})}/></Field>
 <Field label="مبلغ پس‌اندازشده فعلی"><input className="form-input" inputMode="numeric" value={goal.currentAmount} onChange={e=>setGoal({...goal,currentAmount:e.target.value})}/></Field>
 <Field label="تاریخ هدف (اختیاری)"><PersianDatePicker value={goal.targetDate} onChange={value =>setGoal({...goal,targetDate:value})} /></Field><div className="md:col-span-2"><Button type="submit" disabled={busy}><Plus size={14}/>ایجاد هدف</Button></div></form>
 {planning.goals.length?planning.goals.map(item=><article key={item.id} className="rounded-xl border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><strong>{item.title}</strong><p className="text-xs text-muted-foreground mt-1">{item.targetDate?"تاریخ هدف: "+jalaliDate(item.targetDate):"بدون تاریخ هدف"}</p></div><span className="text-sm font-semibold">{faNumber(Math.round(item.progress))}٪</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:String(item.progress)+"%"}}/></div><p className="mt-2 text-xs text-muted-foreground">{money(item.currentAmount)} از {money(item.targetAmount)} تومان</p>
 {item.status!=="completed"&&<div className="mt-3 flex gap-2"><input className="form-input max-w-48" inputMode="numeric" placeholder="مبلغ پس‌انداز جدید" value={contributions[item.id]??""} onChange={e=>setContributions({...contributions,[item.id]:e.target.value})}/><Button size="sm" disabled={busy||!contributions[item.id]} onClick={()=>void run(()=>contributeToGoalFn({data:{goalId:item.id,amount:clean(contributions[item.id]??"")}}))}>ثبت پس‌انداز</Button></div>}
 {item.status==="completed"&&<p className="mt-2 text-xs text-income flex items-center gap-1"><CheckCircle2 size={14}/>هدف تکمیل شده است</p>}</article>):<Empty>هنوز هدف پس‌اندازی تعریف نشده است.</Empty>}</section>}
 {showRecurring&&<section className="grid gap-3"><h3 className="font-semibold flex items-center gap-2"><Repeat2 size={17}/>هزینه‌های تکرارشونده</h3>
 <form className="grid gap-2 rounded-xl border p-3 md:grid-cols-2" onSubmit={e=>{e.preventDefault();void run(()=>createRecurringExpenseFn({data:{...recurring,amount:clean(recurring.amount)}}));setRecurring({...recurring,title:"",amount:"",categoryId:"",nextDueDate:today()});}}>
 <Field label="عنوان پرداخت"><input className="form-input" required minLength={2} value={recurring.title} onChange={e=>setRecurring({...recurring,title:e.target.value})} placeholder="مثلاً اجاره خانه"/></Field>
 <Field label="مبلغ (تومان)"><input className="form-input" required inputMode="numeric" value={recurring.amount} onChange={e=>setRecurring({...recurring,amount:e.target.value})}/></Field>
 <Field label="حساب پرداخت"><select className="form-input" required value={recurring.accountId} onChange={e=>setRecurring({...recurring,accountId:e.target.value})}><option value="">انتخاب حساب</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
 <Field label="دسته‌بندی"><select className="form-input" value={recurring.categoryId} onChange={e=>setRecurring({...recurring,categoryId:e.target.value})}><option value="">بدون دسته‌بندی</option>{categories.filter(c=>c.type==="expense"&&c.isActive).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
 <Field label="تناوب"><select className="form-input" value={recurring.frequency} onChange={e=>setRecurring({...recurring,frequency:e.target.value as typeof recurring.frequency})}><option value="monthly">ماهانه</option><option value="weekly">هفتگی</option><option value="yearly">سالانه</option></select></Field>
 <Field label="سررسید بعدی"><PersianDatePicker value={recurring.nextDueDate} onChange={value =>setRecurring({...recurring,nextDueDate:value})} required /></Field>
 <div className="md:col-span-2"><Button type="submit" disabled={busy||!accounts.length}><Plus size={14}/>ثبت پرداخت دوره‌ای</Button></div></form>
 {planning.recurring.length?planning.recurring.map(item=><article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><strong>{item.title}</strong><p className="mt-1 text-xs text-muted-foreground">{item.categoryName??"بدون دسته‌بندی"} · {item.accountName} · {item.frequency==="monthly"?"ماهانه":item.frequency==="weekly"?"هفتگی":"سالانه"}</p><p className="mt-1 text-xs text-muted-foreground">سررسید بعدی: {jalaliDate(item.nextDueDate)} · {item.nextDueDate<today()?"عقب‌افتاده":item.nextDueDate===today()?"سررسید امروز":"در انتظار"}</p></div><div className="flex items-center gap-2"><strong className="text-sm">{money(item.amount)} تومان</strong><Button size="sm" disabled={busy} onClick={()=>void run(()=>payRecurringExpenseFn({data:{id:item.id}}))}>ثبت پرداخت</Button><Button size="sm" variant="ghost" disabled={busy} onClick={()=>void run(()=>archiveRecurringExpenseFn({data:{id:item.id}}))}>غیرفعال</Button></div></article>):<Empty>هنوز هزینه دوره‌ای ثبت نشده است.</Empty>}</section>}
 </div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="form-field">{label}{children}</label>;}
function Empty({children}:{children:React.ReactNode}){return <div className="empty-state">{children}</div>;}
</Field>
 <div className="md:col-span-2"><Button type="submit" disabled={busy||!accounts.length}><Plus size={14}/>ثبت پرداخت دوره‌ای</Button></div></form>
 {planning.recurring.length?planning.recurring.map(item=><article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><strong>{item.title}</strong><p className="mt-1 text-xs text-muted-foreground">{item.categoryName??"بدون دسته‌بندی"} · {item.accountName} · {item.frequency==="monthly"?"ماهانه":item.frequency==="weekly"?"هفتگی":"سالانه"}</p><p className="mt-1 text-xs text-muted-foreground">سررسید بعدی: {jalaliDate(item.nextDueDate)} · {item.nextDueDate<today()?"عقب‌افتاده":item.nextDueDate===today()?"سررسید امروز":"در انتظار"}</p></div><div className="flex items-center gap-2"><strong className="text-sm">{money(item.amount)} تومان</strong><Button size="sm" disabled={busy} onClick={()=>void run(()=>payRecurringExpenseFn({data:{id:item.id}}))}>ثبت پرداخت</Button><Button size="sm" variant="ghost" disabled={busy} onClick={()=>void run(()=>archiveRecurringExpenseFn({data:{id:item.id}}))}>غیرفعال</Button></div></article>):<Empty>هنوز هزینه دوره‌ای ثبت نشده است.</Empty>}</section>}
 </div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="form-field">{label}{children}</label>;}
function Empty({children}:{children:React.ReactNode}){return <div className="empty-state">{children}</div>;}
