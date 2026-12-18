import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Search, ChevronLeft, ChevronRight, TrendingUp, Wallet, ChartNoAxesCombined, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { faNumber, jalaliDate, toman } from "@/lib/persian";
import type { WalletSnapshot } from "./ledger/ledger.server";
import type { getFinancialReports, searchAdvancedTransactions } from "./reports.server";
import { getFinancialReportsFn, searchAdvancedTransactionsFn } from "./reports.functions";

import { PersianDatePicker } from "@/components/ui/persian-date-picker";

type Reports = Awaited<ReturnType<typeof getFinancialReports>>;
type SearchResult = Awaited<ReturnType<typeof searchAdvancedTransactions>>;
type Account = WalletSnapshot["accounts"][number];
type SearchFilters = {query:string;type:"all"|"income"|"expense"|"transfer"|"adjustment"|"asset_buy"|"asset_sell";accountId:string;categoryId:string;fromDate:string;toDate:string};
const money=(value:number|string)=>toman(Number(value)||0);
const labels:Record<string,string>={income:"درآمد",expense:"هزینه",transfer:"انتقال",adjustment:"تسویه بدهی/طلب",asset_buy:"خرید دارایی",asset_sell:"فروش دارایی"};
const typeStyle=(type:string)=>type==="income"?"text-income":type==="expense"?"text-expense":"text-muted-foreground";

export function ReportsPanel({initial,accounts}:{initial:Reports;accounts:Account[]}) {
 const now=new Date();
 const [mode,setMode]=useState<"month"|"year">("month");
 const [year,setYear]=useState(String(now.getFullYear()));
 const [month,setMonth]=useState(String(now.getMonth()+1));
 const [report,setReport]=useState(initial);
 const [searchResult,setSearchResult]=useState<SearchResult|null>(null);
 const [filters,setFilters]=useState<SearchFilters>({query:"",type:"all",accountId:"",categoryId:"",fromDate:"",toDate:""});
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 async function loadReport(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");try{const next=await getFinancialReportsFn({data:{mode,year:Number(year),month:Number(month)}});setReport(next);}catch(err){setError(err instanceof Error?err.message:"گزارش دریافت نشد.");}finally{setBusy(false);}}
 async function runSearch(page=1){setBusy(true);setError("");try{const result=await searchAdvancedTransactionsFn({data:{...filters,accountId:filters.accountId||undefined,categoryId:filters.categoryId||undefined,fromDate:filters.fromDate||undefined,toDate:filters.toDate||undefined,page,pageSize:25}});setSearchResult(result);}catch(err){setError(err instanceof Error?err.message:"جستجوی تراکنش‌ها انجام نشد.");}finally{setBusy(false);}}
 const expenses=report.categories.filter(row=>row.type==="expense").sort((a,b)=>b.total-a.total).slice(0,8);
 const incomes=report.categories.filter(row=>row.type==="income").sort((a,b)=>b.total-a.total).slice(0,8);
 return <div className="grid gap-6">
  {error&&<p className="form-error" role="alert">{error}</p>}
  <section className="grid gap-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold flex items-center gap-2"><ChartNoAxesCombined size={17}/>گزارش درآمد و هزینه</h3><p className="mt-1 text-xs text-muted-foreground">فقط درآمد و هزینه مصرفی؛ انتقال و خرید دارایی در این جمع‌ها نیست.</p></div></div>
   <form onSubmit={loadReport} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-4">
    <Field label="بازه گزارش"><select className="form-input" value={mode} onChange={e=>setMode(e.target.value as "month"|"year")}><option value="month">ماهانه</option><option value="year">سالانه</option></select></Field>
    <Field label="سال"><input className="form-input" inputMode="numeric" pattern="\d{4}" value={year} onChange={e=>setYear(e.target.value)}/></Field>
    {mode==="month"&&<Field label="ماه"><select className="form-input" value={month} onChange={e=>setMonth(e.target.value)}>{Array.from({length:12},(_,i)=><option key={i+1} value={String(i+1)}>{faNumber(i+1)}</option>)}</select></Field>}
    <div className="flex items-end"><Button type="submit" className="w-full" disabled={busy}>نمایش گزارش</Button></div>
   </form>
   <div className="grid gap-3 sm:grid-cols-3">
    <Metric label="مجموع درآمد" value={money(report.totals.income)} icon={TrendingUp}/>
    <Metric label="مجموع هزینه" value={money(report.totals.expense)} icon={Wallet}/>
    <Metric label="خالص جریان نقدی" value={money(report.totals.net)} icon={ChartNoAxesCombined} note={"نرخ پس‌انداز: "+faNumber(report.totals.savingRate)+"٪"}/>
   </div>
   <div className="rounded-xl border p-3"><h4 className="mb-3 text-sm font-semibold">روند درآمد و هزینه</h4>{report.trend.some(row=>row.income||row.expense)?<div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={report.trend} margin={{top:8,right:8,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fontSize:10,fill:"var(--muted-foreground)"}}/><YAxis width={48} axisLine={false} tickLine={false} tickFormatter={v=>faNumber(Math.round(Number(v)/1000000))+"م"} tick={{fontSize:10,fill:"var(--muted-foreground)"}}/><Tooltip formatter={v=>money(Number(v))+" تومان"}/><Legend/><Bar dataKey="income" name="درآمد" fill="var(--income)" radius={[4,4,0,0]}/><Bar dataKey="expense" name="هزینه" fill="var(--expense)" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>:<Empty>در این بازه درآمد یا هزینه‌ای ثبت نشده است.</Empty>}</div>
   <div className="grid gap-3 lg:grid-cols-2">
    <CategoryList title="هزینه به تفکیک دسته‌بندی" rows={expenses}/>
    <CategoryList title="درآمد به تفکیک دسته‌بندی" rows={incomes}/>
   </div>
  </section>
  <section className="grid gap-3">
   <div><h3 className="font-semibold flex items-center gap-2"><Wallet size={17}/>گردش حساب‌های بانکی</h3><p className="mt-1 text-xs text-muted-foreground">ورودی و خروجی هر حساب در بازه انتخاب‌شده؛ انتقال‌ها جدا از درآمد و هزینه نشان داده می‌شوند.</p></div>
   {report.accounts.length?<div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[760px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["حساب","درآمد","هزینه","انتقال ورودی","انتقال خروجی","خرید دارایی","فروش دارایی","تسویه ورودی","تسویه خروجی","خالص گردش"].map(x=><th key={x} className="p-3 text-right font-medium">{x}</th>)}</tr></thead><tbody>{report.accounts.map(row=><tr key={row.id} className="border-t"><td className="p-3 font-medium">{row.name}</td><td className="p-3">{money(row.income)}</td><td className="p-3">{money(row.expense)}</td><td className="p-3">{money(row.transferIn)}</td><td className="p-3">{money(row.transferOut)}</td><td className="p-3">{money(row.assetBuy)}</td><td className="p-3">{money(row.assetSell)}</td><td className="p-3">{money(row.adjustmentIn)}</td><td className="p-3">{money(row.adjustmentOut)}</td><td className={"p-3 font-semibold "+(row.netMovement>=0?"text-income":"text-expense")}>{money(row.netMovement)}</td></tr>)}</tbody></table></div>:<Empty>حسابی برای گزارش وجود ندارد.</Empty>}
  </section>
  <section className="grid gap-3">
   <div><h3 className="font-semibold flex items-center gap-2"><Coins size={17}/>سود و زیان سرمایه‌گذاری‌ها</h3><p className="mt-1 text-xs text-muted-foreground">ارزش روز بر اساس آخرین قیمت دستی ثبت‌شده است؛ سود تحقق‌نیافته در نبود قیمت روز بر مبنای بهای تمام‌شده صفر خواهد بود.</p></div>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Metric label="ارزش فعلی" value={money(report.investments.totals.currentValue)} icon={Coins}/><Metric label="بهای تمام‌شده" value={money(report.investments.totals.costBasis)} icon={Wallet}/><Metric label="تحقق‌یافته" value={money(report.investments.totals.realized)} icon={TrendingUp}/><Metric label="تحقق‌نیافته" value={money(report.investments.totals.unrealized)} icon={ChartNoAxesCombined}/><Metric label="سود/زیان کل" value={money(report.investments.totals.profit)} icon={Coins}/></div>
   {report.investments.assets.length?<div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[640px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["دارایی","موجودی","بهای تمام‌شده","ارزش فعلی","تحقق‌یافته","تحقق‌نیافته","سود/زیان کل"].map(x=><th key={x} className="p-3 text-right font-medium">{x}</th>)}</tr></thead><tbody>{report.investments.assets.map(row=><tr key={row.id} className="border-t"><td className="p-3 font-medium">{row.name}</td><td className="p-3">{faNumber(row.quantity)} {row.unit}</td><td className="p-3">{money(row.costBasis)}</td><td className="p-3">{money(row.currentValue)}</td><td className="p-3">{money(row.realized)}</td><td className="p-3">{money(row.unrealized)}</td><td className={"p-3 font-semibold "+(row.profit>=0?"text-income":"text-expense")}>{money(row.profit)}</td></tr>)}</tbody></table></div>:<Empty>هنوز سرمایه‌گذاری ثبت نشده است.</Empty>}
  </section>
  <section className="grid gap-3">
   <div><h3 className="font-semibold flex items-center gap-2"><ChartNoAxesCombined size={17}/>تغییرات دارایی خالص خانواده</h3><p className="mt-1 text-xs text-muted-foreground">۱۲ ماه اخیر؛ شامل موجودی حساب‌ها، ارزش دارایی‌ها، مطالبات و کسر بدهی‌ها.</p></div>
   {report.netWorth.some(row=>row.netWorth!==0)?<div className="h-72 rounded-xl border p-3"><ResponsiveContainer width="100%" height="100%"><LineChart data={report.netWorth} margin={{top:8,right:8,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fontSize:10,fill:"var(--muted-foreground)"}}/><YAxis width={52} axisLine={false} tickLine={false} tickFormatter={v=>faNumber(Math.round(Number(v)/1000000))+"م"} tick={{fontSize:10,fill:"var(--muted-foreground)"}}/><Tooltip formatter={v=>money(Number(v))+" تومان"}/><Line type="monotone" dataKey="netWorth" name="دارایی خالص" stroke="var(--chart-1)" strokeWidth={2.5} dot={false}/><Line type="monotone" dataKey="cash" name="موجودی حساب‌ها" stroke="var(--chart-2)" strokeWidth={1.5} dot={false}/><Line type="monotone" dataKey="assets" name="دارایی سرمایه‌گذاری" stroke="var(--chart-3)" strokeWidth={1.5} dot={false}/></LineChart></ResponsiveContainer></div>:<Empty>برای محاسبه دارایی خالص، حساب‌ها و دارایی‌های خانواده را ثبت کنید.</Empty>}
  </section>
  <section className="grid gap-3">
   <div><h3 className="font-semibold flex items-center gap-2"><Search size={17}/>جست‌وجوی پیشرفته تراکنش‌ها</h3><p className="mt-1 text-xs text-muted-foreground">جستجو روی کل سوابق ذخیره‌شده انجام می‌شود، نه فقط ۱۰۰ تراکنش اخیر.</p></div>
   <form onSubmit={e=>{e.preventDefault();void runSearch(1);}} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-4">
    <Field label="عبارت جستجو"><input className="form-input" value={filters.query} onChange={e=>setFilters({...filters,query:e.target.value})} placeholder="شرح، حساب، دسته یا ثبت‌کننده"/></Field>
    <Field label="نوع تراکنش"><select className="form-input" value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value as SearchFilters["type"]})}><option value="all">همه انواع</option><option value="income">درآمد</option><option value="expense">هزینه</option><option value="transfer">انتقال</option><option value="asset_buy">خرید دارایی</option><option value="asset_sell">فروش دارایی</option><option value="adjustment">تسویه بدهی/طلب</option></select></Field>
    <Field label="حساب"><select className="form-input" value={filters.accountId} onChange={e=>setFilters({...filters,accountId:e.target.value})}><option value="">همه حساب‌ها</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
    <Field label="دسته‌بندی"><select className="form-input" value={filters.categoryId} onChange={e=>setFilters({...filters,categoryId:e.target.value})}><option value="">همه دسته‌ها</option>{report.categoryOptions.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
    <Field label="از تاریخ"><PersianDatePicker value={filters.fromDate} onChange={value =>setFilters({...filters,fromDate:value})} /></Field>
    <Field label="تا تاریخ"><PersianDatePicker value={filters.toDate} onChange={value =>setFilters({...filters,toDate:value})} /></Field>
    <div className="flex items-end gap-2"><Button type="submit" className="w-full" disabled={busy}><Search size={14}/>جستجو</Button><Button type="button" variant="outline" onClick={()=>{setFilters({query:"",type:"all",accountId:"",categoryId:"",fromDate:"",toDate:""});setSearchResult(null);}}>پاک‌کردن</Button></div>
   </form>
   {searchResult&&<><p className="text-xs text-muted-foreground">{faNumber(searchResult.total)} نتیجه · صفحه {faNumber(searchResult.page)} از {faNumber(searchResult.pages)}</p>{searchResult.rows.length?<div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[700px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["شرح","نوع","مبلغ","حساب","دسته‌بندی","ثبت‌کننده","تاریخ"].map(x=><th key={x} className="p-3 text-right font-medium">{x}</th>)}</tr></thead><tbody>{searchResult.rows.map(row=><tr key={row.id} className="border-t"><td className="p-3">{row.description||row.assetName||"بدون شرح"}</td><td className="p-3">{labels[row.type]??row.type}</td><td className={"p-3 font-semibold "+typeStyle(row.type)}>{money(row.amount)}</td><td className="p-3">{row.type==="transfer"?(row.fromAccountName??"—")+" ← "+(row.toAccountName??"—"):row.type==="income"?(row.toAccountName??"—"):(row.fromAccountName??"—")}</td><td className="p-3">{row.category??row.assetName??"—"}</td><td className="p-3">{row.actor??"—"}</td><td className="p-3 text-xs text-muted-foreground">{jalaliDate(row.transactionDate)}</td></tr>)}</tbody></table></div>:<Empty>تراکنشی با این فیلترها پیدا نشد.</Empty>}
   <div className="flex items-center justify-between"><Button size="sm" variant="outline" disabled={busy||searchResult.page<=1} onClick={()=>void runSearch(searchResult.page-1)}><ChevronRight size={14}/>قبلی</Button><Button size="sm" variant="outline" disabled={busy||searchResult.page>=searchResult.pages} onClick={()=>void runSearch(searchResult.page+1)}><ChevronLeft size={14}/>بعدی</Button></div></>}
  </section>
 </div>;
}
function Metric({label,value,icon:Icon,note}:{label:string;value:string;icon:typeof TrendingUp;note?:string}){return <article className="rounded-xl border p-3"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{label}</span><Icon size={16}/></div><p className="mt-2 text-lg font-semibold tabular-nums">{value}<span className="mr-1 text-[10px] font-normal text-muted-foreground">تومان</span></p>{note&&<p className="mt-1 text-[10px] text-muted-foreground">{note}</p>}</article>;}
function CategoryList({title,rows}:{title:string;rows:{categoryId:string|null;categoryName:string;total:number}[]}){return <div className="rounded-xl border p-3"><h4 className="mb-3 text-sm font-semibold">{title}</h4>{rows.length?rows.map(row=><div key={row.categoryId??row.categoryName} className="flex items-center justify-between gap-3 border-t py-2 text-sm first:border-0"><span>{row.categoryName}</span><strong className="tabular-nums">{money(row.total)} تومان</strong></div>):<Empty>داده‌ای برای نمایش نیست.</Empty>}</div>;}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="form-field">{label}{children}</label>;}
function Empty({children}:{children:React.ReactNode}){return <div className="rounded-xl bg-muted/40 p-4 text-center text-xs text-muted-foreground">{children}</div>;}
</Field>
    <div className="flex items-end gap-2"><Button type="submit" className="w-full" disabled={busy}><Search size={14}/>جستجو</Button><Button type="button" variant="outline" onClick={()=>{setFilters({query:"",type:"all",accountId:"",categoryId:"",fromDate:"",toDate:""});setSearchResult(null);}}>پاک‌کردن</Button></div>
   </form>
   {searchResult&&<><p className="text-xs text-muted-foreground">{faNumber(searchResult.total)} نتیجه · صفحه {faNumber(searchResult.page)} از {faNumber(searchResult.pages)}</p>{searchResult.rows.length?<div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[700px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["شرح","نوع","مبلغ","حساب","دسته‌بندی","ثبت‌کننده","تاریخ"].map(x=><th key={x} className="p-3 text-right font-medium">{x}</th>)}</tr></thead><tbody>{searchResult.rows.map(row=><tr key={row.id} className="border-t"><td className="p-3">{row.description||row.assetName||"بدون شرح"}</td><td className="p-3">{labels[row.type]??row.type}</td><td className={"p-3 font-semibold "+typeStyle(row.type)}>{money(row.amount)}</td><td className="p-3">{row.type==="transfer"?(row.fromAccountName??"—")+" ← "+(row.toAccountName??"—"):row.type==="income"?(row.toAccountName??"—"):(row.fromAccountName??"—")}</td><td className="p-3">{row.category??row.assetName??"—"}</td><td className="p-3">{row.actor??"—"}</td><td className="p-3 text-xs text-muted-foreground">{jalaliDate(row.transactionDate)}</td></tr>)}</tbody></table></div>:<Empty>تراکنشی با این فیلترها پیدا نشد.</Empty>}
   <div className="flex items-center justify-between"><Button size="sm" variant="outline" disabled={busy||searchResult.page<=1} onClick={()=>void runSearch(searchResult.page-1)}><ChevronRight size={14}/>قبلی</Button><Button size="sm" variant="outline" disabled={busy||searchResult.page>=searchResult.pages} onClick={()=>void runSearch(searchResult.page+1)}><ChevronLeft size={14}/>بعدی</Button></div></>}
  </section>
 </div>;
}
function Metric({label,value,icon:Icon,note}:{label:string;value:string;icon:typeof TrendingUp;note?:string}){return <article className="rounded-xl border p-3"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{label}</span><Icon size={16}/></div><p className="mt-2 text-lg font-semibold tabular-nums">{value}<span className="mr-1 text-[10px] font-normal text-muted-foreground">تومان</span></p>{note&&<p className="mt-1 text-[10px] text-muted-foreground">{note}</p>}</article>;}
function CategoryList({title,rows}:{title:string;rows:{categoryId:string|null;categoryName:string;total:number}[]}){return <div className="rounded-xl border p-3"><h4 className="mb-3 text-sm font-semibold">{title}</h4>{rows.length?rows.map(row=><div key={row.categoryId??row.categoryName} className="flex items-center justify-between gap-3 border-t py-2 text-sm first:border-0"><span>{row.categoryName}</span><strong className="tabular-nums">{money(row.total)} تومان</strong></div>):<Empty>داده‌ای برای نمایش نیست.</Empty>}</div>;}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="form-field">{label}{children}</label>;}
function Empty({children}:{children:React.ReactNode}){return <div className="rounded-xl bg-muted/40 p-4 text-center text-xs text-muted-foreground">{children}</div>;}
