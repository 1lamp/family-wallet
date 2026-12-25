import { PersianDatePicker } from "@/components/ui/persian-date-picker";
import { useState } from "react";
import { Plus, Coins, HandCoins, Gem, Landmark, Banknote, ChartNoAxesCombined, Bitcoin, RefreshCw, Search, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { faNumber, jalaliDate, toman } from "@/lib/persian";
import {
  addDebtInstallmentFn, createAssetFn, createDebtFn, payDebtInstallmentFn, searchTsetmcInstrumentsFn,
  recordAssetOperationFn, recordAssetPriceFn, recordPortfolioTradeFn, refreshPortfolioQuoteFn,
} from "./assets-debts.functions";
import type { WalletSnapshot } from "./ledger/ledger.server";


type Portfolio = Awaited<ReturnType<typeof import("./assets-debts.server").getAssetsDebtsSnapshot>>;
type TsetmcInstrument = Awaited<ReturnType<typeof searchTsetmcInstrumentsFn>>[number];
type Account = WalletSnapshot["accounts"][number];
const money = (n: number | string) => toman(Number(n) || 0);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const clean = (v: string) => v.replace(/[٬,\\s]/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const assetTypes = { gold: "طلا", coin: "سکه", crypto: "رمزارز", fund: "صندوق", stock: "سهام", currency: "ارز", other: "سایر" };
const units = { gold: "گرم", coin: "عدد", crypto: "واحد", fund: "واحد", stock: "سهم", currency: "واحد", other: "واحد" };

export function AssetsDebtsPanel({ portfolio, accounts, onRefresh, section }: { portfolio: Portfolio; accounts: Account[]; onRefresh: () => Promise<void>; section:"assets"|"debts" }) {
  const [dialog, setDialog] = useState<"asset"|"trade"|"operation"|"debt"|"installment"|"price"|"ledger"|null>(null);
  const [selectedGroup, setSelectedGroup] = useState<"overview"|"gold"|"coin"|"currency"|"investment">("overview");
  const [assetId, setAssetId] = useState("");
  const [debtId, setDebtId] = useState("");
  const [installmentId, setInstallmentId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asset, setAsset] = useState({name:"",symbol:"",externalSymbol:"",type:"gold" as keyof typeof assetTypes,unit:"گرم",purity:"",coinKind:"" as ""|"full"|"half"|"quarter"|"gram"|"emami"|"bahar",fundMarket:"" as ""|"listed"|"unlisted",priceBasis:"nav_redeem" as "nav_issue"|"nav_redeem"|"nav_statistical"});
  const [operation, setOperation] = useState({type:"buy" as "buy"|"sell",quantity:"",unitPrice:"",fee:"0",accountId:"",transactionDate:today(),description:""});
  const [price, setPrice] = useState("");
  const [portfolioLedgerPage, setPortfolioLedgerPage] = useState(1);
  const [tradeSide, setTradeSide] = useState<"buy"|"sell">("buy");
  const [tradeType, setTradeType] = useState<"stock"|"fund">("stock");
  const [tradeAssetId, setTradeAssetId] = useState("");
  const [tradeQuery, setTradeQuery] = useState("");
  const [tradeResults, setTradeResults] = useState<TsetmcInstrument[]>([]);
  const [selectedTradeInstrument, setSelectedTradeInstrument] = useState<TsetmcInstrument | null>(null);
  const [tradeDraft, setTradeDraft] = useState({quantity:"",unitPrice:"",accountId:"",transactionDate:today(),description:"",fundMarket:"listed" as "listed"|"unlisted",fundCategory:"equity" as "equity"|"mixed"|"gold_commodity"|"fixed_income",priceBasis:"nav_redeem" as "nav_issue"|"nav_redeem"|"nav_statistical"});
  const [debt, setDebt] = useState({title:"",type:"payable" as "payable"|"receivable",personName:"",totalAmount:"",dueDate:"",description:""});
  const [installment, setInstallment] = useState({amount:"",dueDate:today(),description:""});
  const [payment, setPayment] = useState({accountId:"",transactionDate:today()});

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await action(); setDialog(null); await onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "عملیات انجام نشد."); }
    finally { setBusy(false); }
  }
  const categoryProfit = (...types: Portfolio["assets"][number]["type"][]) => portfolio.assets.filter((item) => types.includes(item.type)).reduce((sum, item) => sum + item.unrealized, 0);

  const searchInstruments = async () => { setBusy(true); setError(""); try { setTradeResults(await searchTsetmcInstrumentsFn({data:{query:tradeQuery.trim()}})); } catch(e) { setError(e instanceof Error ? e.message : "جست‌وجوی نماد انجام نشد."); } finally { setBusy(false); } };

  const openPortfolioBuy = (type: "stock"|"fund") => { setTradeSide("buy"); setTradeType(type); setTradeAssetId(""); setTradeQuery(""); setTradeResults([]); setSelectedTradeInstrument(null); setTradeDraft({quantity:"",unitPrice:"",accountId:(type==="stock"?accounts.find(a=>a.isBrokerage):accounts.find(a=>!a.isBrokerage))?.id??"",transactionDate:today(),description:"",fundMarket:"listed",fundCategory:"equity",priceBasis:"nav_redeem"}); setDialog("trade"); setError(""); };
  const openPortfolioSell = (a: Portfolio["assets"][number]) => { setTradeSide("sell"); setTradeType(a.type as "stock"|"fund"); setTradeAssetId(a.id); setSelectedTradeInstrument({insCode:"",symbol:a.symbol??"",name:a.name,market:""}); setTradeDraft({quantity:"",unitPrice:"",accountId:(a.type==="stock"?accounts.find(x=>x.isBrokerage):accounts.find(x=>!x.isBrokerage))?.id??"",transactionDate:today(),description:"",fundMarket:a.fundMarket??"listed",fundCategory:a.fundCategory??"equity",priceBasis:a.priceBasis??"nav_redeem"}); setDialog("trade"); setError(""); };
  const tradeRate = Number(tradeType==="stock" ? portfolio.commissionSettings.stockRoundTripFeeRate : ({
    equity: portfolio.commissionSettings.fundEquityRoundTripFeeRate,
    mixed: portfolio.commissionSettings.fundMixedRoundTripFeeRate,
    gold_commodity: portfolio.commissionSettings.fundGoldRoundTripFeeRate,
    fixed_income: portfolio.commissionSettings.fundFixedIncomeRoundTripFeeRate,
  }[tradeDraft.fundCategory]));
  const tradeGross = Number(clean(tradeDraft.quantity)||0) * (Number(clean(tradeDraft.unitPrice)||0) / (tradeType==="stock"?10:1));
  const estimatedFee = tradeSide==="buy" ? tradeGross * tradeRate / 100 : 0;
  const ledgerPageSize = 20;
  const ledgerPageCount = Math.max(1, Math.ceil(portfolio.operations.length / ledgerPageSize));
  const ledgerOperations = portfolio.operations.slice((portfolioLedgerPage - 1) * ledgerPageSize, portfolioLedgerPage * ledgerPageSize);

  const openOperation = (id: string, type: "buy"|"sell") => {
    setInstallmentId(""); setAssetId(id); setOperation({...operation,type,quantity:"",unitPrice:"",fee:"0",accountId:(portfolio.assets.find(a=>a.id===id)?.type==="stock" ? accounts.find(a=>a.isBrokerage)?.id : accounts.find(a=>!a.isBrokerage)?.id) ?? "",transactionDate:today()}); setDialog("operation"); setError("");
  };

  return <div className="grid gap-5">
    <section className="grid grid-cols-2 md:grid-cols-4 gap-2">
      <Summary label="ارزش دارایی‌ها" value={money(portfolio.totals.assetValue)} />
      <Summary label="بهای تمام‌شده" value={money(portfolio.totals.assetCost)} />
      <Summary label="سود/زیان تحقق‌نیافته" value={money(portfolio.totals.unrealized)} />
      <Summary label="سود/زیان تحقق‌یافته" value={money(portfolio.totals.realized)} />
    </section>
    
    {section === "assets" && <section>
      {selectedGroup === "overview" ? <>
        <div className="mb-3"><h3 className="font-semibold flex items-center gap-2"><Coins size={16}/>دارایی‌ها و سرمایه‌گذاری‌ها</h3><p className="mt-1 text-xs text-muted-foreground">برای مشاهده اقلام و ثبت دارایی، یکی از چهار گروه را انتخاب کنید.</p></div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
          <button type="button" onClick={()=>setSelectedGroup("gold")} className="metric rounded-xl border p-3 min-w-0 text-right hover:border-primary/60 transition-colors"><div className="flex items-center gap-2"><Gem size={18} className="text-amber-600"/><span className="text-sm font-semibold">طلا</span></div><p className="mt-3 text-base font-bold tabular-nums">{faNumber(portfolio.summary.goldEquivalentGrams)} گرم</p><p className="mt-1 text-[10px] text-muted-foreground">وزن معادل ۱۸ عیار</p><p className="mt-2 text-sm font-semibold tabular-nums">{money(portfolio.summary.goldValue)} <span className="text-[10px] font-normal">تومان</span></p><p className="mt-1 text-[10px] text-muted-foreground">ارزش روز مجموع طلا</p><ProfitLine value={categoryProfit("gold")}/><span className="mt-3 block text-xs text-primary">مشاهده اقلام ←</span></button>
          <button type="button" onClick={()=>setSelectedGroup("coin")} className="metric rounded-xl border p-3 min-w-0 text-right hover:border-primary/60 transition-colors"><div className="flex items-center gap-2"><Coins size={18} className="text-orange-600"/><span className="text-sm font-semibold">سکه</span></div><p className="mt-3 text-base font-bold tabular-nums">{money(portfolio.summary.coinValue)} <span className="text-[10px] font-normal">تومان</span></p><p className="mt-1 text-[10px] text-muted-foreground">امامی: {faNumber(portfolio.summary.coinCounts.emami)} · بهار آزادی: {faNumber(portfolio.summary.coinCounts.bahar)} · نیم: {faNumber(portfolio.summary.coinCounts.half)} · ربع: {faNumber(portfolio.summary.coinCounts.quarter)} · گرمی: {faNumber(portfolio.summary.coinCounts.gram)}</p><ProfitLine value={categoryProfit("coin")}/><span className="mt-3 block text-xs text-primary">مشاهده اقلام ←</span></button>
          <button type="button" onClick={()=>setSelectedGroup("currency")} className="metric rounded-xl border p-3 min-w-0 text-right hover:border-primary/60 transition-colors"><div className="flex items-center gap-2"><Banknote size={18} className="text-emerald-600"/><Bitcoin size={18} className="text-emerald-600"/><span className="text-sm font-semibold">ارز و رمزارز</span></div><p className="mt-3 text-base font-bold tabular-nums">{portfolio.summary.currencyCryptoUsd === null ? "—" : faNumber(portfolio.summary.currencyCryptoUsd)} $</p><p className="mt-1 text-[10px] text-muted-foreground">{portfolio.summary.usdRateToman ? "معادل دلار بازار آزاد" : "نرخ دلار در دسترس نیست"}</p><p className="mt-2 text-sm font-semibold tabular-nums">{money(portfolio.summary.currencyCryptoToman)} <span className="text-[10px] font-normal">تومان</span></p><ProfitLine value={categoryProfit("currency","crypto")}/><span className="mt-3 block text-xs text-primary">مشاهده اقلام ←</span></button>
          <button type="button" onClick={()=>setSelectedGroup("investment")} className="metric rounded-xl border p-3 min-w-0 text-right hover:border-primary/60 transition-colors"><div className="flex items-center gap-2"><ChartNoAxesCombined size={18} className="text-violet-600"/><Landmark size={18} className="text-violet-600"/><span className="text-sm font-semibold">سهام و صندوق</span></div><p className="mt-3 text-base font-bold tabular-nums">{money(portfolio.summary.investmentValue)} <span className="text-[10px] font-normal">تومان</span></p><p className="mt-1 text-[10px] text-muted-foreground">ارزش کل سهام و صندوق‌ها</p><ProfitLine value={categoryProfit("stock","fund")}/><span className="mt-3 block text-xs text-primary">مشاهده پرتفوی ←</span></button>
        </div>
      </> : <>
        {(() => {
          const groupTypes = selectedGroup === "gold" ? ["gold"] : selectedGroup === "coin" ? ["coin"] : selectedGroup === "currency" ? ["currency","crypto"] : ["stock","fund"];
          const groupTitle = selectedGroup === "gold" ? "طلا" : selectedGroup === "coin" ? "سکه" : selectedGroup === "currency" ? "ارز و رمزارز" : "سهام و صندوق";
          const groupAssets = portfolio.assets.filter(a => groupTypes.includes(a.type));
          const defaultType = selectedGroup === "gold" ? "gold" : selectedGroup === "coin" ? "coin" : selectedGroup === "currency" ? "currency" : "stock";
          return <>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div><button type="button" className="text-xs text-primary mb-1" onClick={()=>setSelectedGroup("overview")}>← بازگشت به چهار گروه</button><h3 className="font-semibold">{groupTitle}</h3><p className="text-xs text-muted-foreground mt-1">{faNumber(groupAssets.length)} {selectedGroup==="investment"?"نماد دارای موجودی":"قلم ثبت‌شده"} · مجموع ارزش: {money(groupAssets.reduce((sum,a)=>sum+a.currentValue,0))} تومان</p></div>
              {selectedGroup === "investment" ? <div className="flex flex-wrap gap-2"><Button size="sm" onClick={()=>openPortfolioBuy("stock")}><Plus size={14}/>خرید سهام</Button><Button size="sm" variant="outline" onClick={()=>openPortfolioBuy("fund")}><Plus size={14}/>خرید صندوق</Button></div> : selectedGroup === "coin" ? <span className="text-xs text-muted-foreground">پنج نوع سکه و قیمت روز آن‌ها به‌صورت خودکار نمایش داده می‌شود.</span> : <Button size="sm" onClick={()=>{setAsset({name:"",symbol:"",externalSymbol:"",type:defaultType as keyof typeof assetTypes,unit:units[defaultType as keyof typeof units],purity:"",coinKind:"",fundMarket:"",priceBasis:"nav_redeem"});setError("");setDialog("asset");}}><Plus size={14}/>افزودن {selectedGroup==="gold"?"طلا":"ارز یا رمزارز"}</Button>}
            </div>
            {groupAssets.length ? <div className="w-full min-w-0 overflow-x-auto"><table className="transaction-table"><thead><tr><th>قلم سرمایه‌گذاری</th><th>موجودی</th><th>میانگین خرید</th><th>قیمت روز</th><th>ارزش فعلی</th><th>سود/زیان</th><th>عملیات</th></tr></thead><tbody>{groupAssets.map(a=><tr key={a.id}><td>{a.name}<small className="block text-muted-foreground">{assetTypes[a.type as keyof typeof assetTypes]}{a.type==="gold"&&a.purity? ` · عیار ${a.purity}`:""}{a.type==="coin"&&a.coinKind? ` · ${({full:"تمام",emami:"امامی",bahar:"بهار آزادی",half:"نیم",quarter:"ربع",gram:"گرمی"} as const)[a.coinKind]}`:""}{a.type==="fund"&&a.fundMarket? ` · ${a.fundMarket==="listed"?"بورسی":"غیربورسی"}`:""}{a.symbol? ` · ${a.symbol}`:""}{a.externalSymbol? ` · ${a.externalSymbol}`:""}</small></td><td>{faNumber(a.quantity)} {a.unit}</td><td>{a.type==="stock"?faNumber(a.averageCost*10):money(a.averageCost)} <small className="text-muted-foreground">{a.type==="stock"?"ریال":"تومان"}</small></td><td><div className="flex items-center gap-2">{a.hasMarketPrice?(a.type==="stock"?faNumber((a.latestPrice??0)*10):money(a.latestPrice??0)):<span className="text-muted-foreground">بهای خرید</span>}<Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="ثبت یا به‌روزرسانی قیمت روز" aria-label="ثبت یا به‌روزرسانی قیمت روز" onClick={()=>{if(a.type==="stock") void run(()=>refreshPortfolioQuoteFn({data:{assetId:a.id}})); else if(["gold","coin","currency","crypto"].includes(a.type)) void run(async()=>{}); else {setAssetId(a.id);setPrice("");setDialog("price");}}}><RefreshCw size={14}/></Button></div></td><td>{money(a.currentValue)}</td><td className={a.unrealized>=0?"text-income":"text-expense"}>{money(a.unrealized)}</td><td><div className="flex gap-1">{selectedGroup === "investment" ? <Button size="sm" variant="outline" disabled={a.quantity<=0} onClick={()=>openPortfolioSell(a)}>فروش</Button> : <><Button size="sm" variant="outline" onClick={()=>openOperation(a.id,"buy")}>خرید</Button><Button size="sm" variant="outline" disabled={a.quantity<=0} onClick={()=>openOperation(a.id,"sell")}>فروش</Button></>}</div></td></tr>)}</tbody></table></div> : <Empty>{selectedGroup==="investment"?"هنوز نمادی با موجودی در پرتفوی نیست؛ برای شروع، خرید سهام یا خرید صندوق را انتخاب کنید.":`در گروه ${groupTitle} هنوز قلمی ثبت نشده است. از «افزودن» برای تعریف اولین قلم استفاده کنید.`}</Empty>}
            {selectedGroup === "investment" && <div className="mt-5 flex justify-end"><Button type="button" variant="outline" onClick={()=>{setPortfolioLedgerPage(1);setDialog("ledger");}}>دفتر معاملات پرتفوی ({faNumber(portfolio.operations.length)})</Button></div>}
          </>;
        })()}
      </>}

    </section>}
    {section === "debts" && <section>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 className="font-semibold flex items-center gap-2"><HandCoins size={16}/>بدهی‌ها و مطالبات</h3><div className="flex flex-wrap gap-2"><Button size="sm" className="transaction-action-expense" onClick={()=>{setDebt({title:"",type:"payable",personName:"",totalAmount:"",dueDate:"",description:""});setError("");setDialog("debt");}}> <Plus size={14}/>ثبت بدهی</Button><Button size="sm" className="transaction-action-income" onClick={()=>{setDebt({title:"",type:"receivable",personName:"",totalAmount:"",dueDate:"",description:""});setError("");setDialog("debt");}}><Plus size={14}/>ثبت طلب</Button></div></div>
      <div className="grid grid-cols-2 gap-2 mb-3"><Summary label="بدهی باقی‌مانده" value={money(portfolio.totals.payable)}/><Summary label="مطالبات باقی‌مانده" value={money(portfolio.totals.receivable)}/></div>
      {portfolio.debts.length ? <div className="grid gap-3">{portfolio.debts.map(d=><article key={d.id} className="rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><div><strong>{d.title}</strong><p className="text-xs text-muted-foreground mt-1">{d.type==="payable"?"بدهی ما":"طلب ما"}{d.personName? ` · ${d.personName}`:""} · سررسید {jalaliDate(d.dueDate)}</p></div><div className="text-left"><strong>{money(d.remainingAmount)} تومان</strong><p className="text-xs text-muted-foreground">از {money(d.totalAmount)} تومان</p></div></div>
        <div className="mt-3 flex flex-wrap gap-2"></div>
        {d.installments.length>0 && <div className="mt-3 grid gap-2">{d.installments.map(i=><div key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm"><span>{money(i.amount)} تومان · {jalaliDate(i.dueDate)} <small className="text-muted-foreground">{i.status==="paid"?"پرداخت‌شده":i.status==="overdue"?"معوق":"در انتظار"}</small></span>{i.status!=="paid" && d.status==="active" && <Button size="sm" disabled={!accounts.length} onClick={()=>{setInstallmentId(i.id);setPayment({accountId:accounts[0]?.id??"",transactionDate:today()});setDialog("operation");}}>ثبت پرداخت/دریافت</Button>}</div>)}</div>}
      </article>)}</div> : <Empty>هنوز بدهی یا طلبی ثبت نشده است.</Empty>}
    </section>}
    <Dialog open={dialog!==null} onOpenChange={v=>{if(!v)setDialog(null);}}>
      <DialogContent className="wallet-dialog" dir="rtl">
        <DialogTitle>{dialog==="ledger"?"دفتر معاملات پرتفوی":dialog==="trade"?(tradeSide==="buy"?(tradeType==="stock"?"خرید سهام":"خرید صندوق"):(tradeType==="stock"?"فروش سهام":"فروش صندوق")):dialog==="asset"?"تعریف دارایی":dialog==="operation"?(installmentId?"پرداخت قسط":operation.type==="buy"?"ثبت خرید دارایی":"ثبت فروش دارایی"):dialog==="price"?"ثبت قیمت روز":dialog==="debt"?(debt.type==="payable"?"ثبت بدهی":"ثبت طلب"):"افزودن قسط"}</DialogTitle>
        <DialogDescription className="dialog-subtitle">مبالغ دفتر مالی به تومان هستند؛ قیمت هر سهم در معاملات بورسی به ریال وارد می‌شود. اطلاعات در دفتر معاملات و دفتر مالی ذخیره می‌شوند.</DialogDescription>
        {dialog==="ledger" && <div className="grid gap-3">{portfolio.operations.length ? <div className="overflow-x-auto"><table className="transaction-table"><thead><tr><th>تاریخ</th><th>نماد</th><th>نوع</th><th>تعداد</th><th>قیمت واحد</th><th>کارمزد (تومان)</th></tr></thead><tbody>{ledgerOperations.map(op=><tr key={op.id}><td>{jalaliDate(op.transactionDate)}</td><td>{op.assetSymbol||op.assetName||"—"}</td><td className={op.type==="buy"?"text-income":"text-expense"}>{op.type==="buy"?"خرید":"فروش"}</td><td>{faNumber(op.quantity)}</td><td>{faNumber(op.unitPrice*(op.assetType==="stock"?10:1))} <small className="text-muted-foreground">{op.assetType==="stock"?"ریال":"تومان"}</small></td><td>{money(op.fee)}</td></tr>)}</tbody></table></div> : <Empty>هنوز معامله‌ای در پرتفوی ثبت نشده است.</Empty>}<div className="flex items-center justify-between gap-2"><Button type="button" size="sm" variant="outline" disabled={portfolioLedgerPage<=1} onClick={()=>setPortfolioLedgerPage(p=>p-1)}>صفحه قبل</Button><span className="text-xs text-muted-foreground">صفحه {faNumber(portfolioLedgerPage)} از {faNumber(ledgerPageCount)} · هر صفحه ۲۰ معامله</span><Button type="button" size="sm" variant="outline" disabled={portfolioLedgerPage>=ledgerPageCount} onClick={()=>setPortfolioLedgerPage(p=>p+1)}>صفحه بعد</Button></div></div>}
        {dialog==="trade" && <form className="grid gap-3" onSubmit={e=>{e.preventDefault();const picked=selectedTradeInstrument;void run(()=>recordPortfolioTradeFn({data:{type:tradeType,side:tradeSide,assetId:tradeAssetId,name:picked?.name||picked?.symbol||"",symbol:picked?.symbol??"",insCode:picked?.insCode??"",fundMarket:tradeDraft.fundMarket,fundCategory:tradeDraft.fundCategory,priceBasis:tradeDraft.priceBasis,quantity:clean(tradeDraft.quantity),unitPrice:clean(tradeDraft.unitPrice),accountId:tradeDraft.accountId,transactionDate:tradeDraft.transactionDate,description:tradeDraft.description}}));}}>
          {tradeSide==="buy" ? <>
            <div className="grid gap-2"><Field label={tradeType==="stock"?"جست‌وجوی نماد یا نام شرکت در TSETMC":"جست‌وجوی نماد یا نام صندوق"}><input className="form-input" value={tradeQuery} onChange={e=>{setTradeQuery(e.target.value);setSelectedTradeInstrument(null);setTradeResults([]);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void searchInstruments();}}} placeholder={tradeType==="stock"?"مثلاً نوری یا پتروشیمی نوری":"مثلاً یکم یا صندوق درآمد ثابت"}/></Field><Button type="button" variant="outline" disabled={busy||tradeQuery.trim().length<2} onClick={()=>void searchInstruments()}><Search size={14}/>جست‌وجو</Button></div>
            {tradeResults.length>0&&<div className="max-h-44 overflow-y-auto rounded-lg border divide-y">{tradeResults.map(item=><button type="button" key={item.insCode} onClick={()=>setSelectedTradeInstrument(item)} className={`w-full p-3 text-right flex items-center justify-between gap-2 hover:bg-muted/60 ${selectedTradeInstrument?.insCode===item.insCode?"bg-primary/10":""}`}><span><strong>{item.symbol}</strong><small className="block text-muted-foreground">{item.name}</small></span>{selectedTradeInstrument?.insCode===item.insCode&&<Check size={16}/>}</button>)}</div>}
            {tradeType==="fund"&&<><p className="text-xs text-muted-foreground">اگر صندوق در نتایج جست‌وجو نبود، مشخصات صندوق غیربورسی را دستی وارد کنید.</p><Field label="نام صندوق"><input className="form-input" value={selectedTradeInstrument?.name??""} onChange={e=>setSelectedTradeInstrument({insCode:"",symbol:selectedTradeInstrument?.symbol??"",name:e.target.value,market:""})}/></Field><Field label="نماد صندوق"><input className="form-input" value={selectedTradeInstrument?.symbol??""} onChange={e=>setSelectedTradeInstrument({insCode:"",symbol:e.target.value,name:selectedTradeInstrument?.name??"",market:""})}/></Field><Field label="نوع صندوق"><select className="form-input" value={tradeDraft.fundMarket} onChange={e=>setTradeDraft({...tradeDraft,fundMarket:e.target.value as "listed"|"unlisted"})}><option value="listed">بورسی</option><option value="unlisted">غیربورسی</option></select></Field><Field label="دسته‌بندی صندوق برای محاسبه کارمزد"><select className="form-input" value={tradeDraft.fundCategory} onChange={e=>setTradeDraft({...tradeDraft,fundCategory:e.target.value as typeof tradeDraft.fundCategory})}><option value="equity">صندوق سهامی</option><option value="mixed">صندوق مختلط</option><option value="gold_commodity">صندوق طلا و کالایی</option><option value="fixed_income">صندوق درآمد ثابت</option></select></Field><Field label="مبنای NAV"><select className="form-input" value={tradeDraft.priceBasis} onChange={e=>setTradeDraft({...tradeDraft,priceBasis:e.target.value as typeof tradeDraft.priceBasis})}><option value="nav_redeem">NAV ابطال</option><option value="nav_issue">NAV صدور</option><option value="nav_statistical">NAV آماری</option></select></Field></>}
            {selectedTradeInstrument&&<p className="text-xs text-income">نماد انتخاب‌شده: {selectedTradeInstrument.symbol} · {selectedTradeInstrument.name}</p>}
          </> : <div className="rounded-lg border p-3 text-sm">نماد: <strong>{selectedTradeInstrument?.symbol}</strong> · {selectedTradeInstrument?.name}</div>}
          <Field label={tradeType==="stock"?"حساب تسویه کارگزاری":"حساب بانکی یا کیف پول نقدی"}><select className="form-input" required value={tradeDraft.accountId} onChange={e=>setTradeDraft({...tradeDraft,accountId:e.target.value})}><option value="">انتخاب حساب</option>{accounts.filter(a=>tradeType==="stock"?a.isBrokerage:!a.isBrokerage).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          <Field label="تعداد / واحد"><input className="form-input" required inputMode="decimal" value={tradeDraft.quantity} onChange={e=>setTradeDraft({...tradeDraft,quantity:e.target.value})}/></Field>
          <Field label={tradeType==="stock"?"قیمت هر سهم (ریال)":"قیمت هر واحد (تومان)"}><input className="form-input" required inputMode="numeric" value={tradeDraft.unitPrice} onChange={e=>setTradeDraft({...tradeDraft,unitPrice:e.target.value})}/></Field>
          <div className="rounded-lg bg-muted/40 p-3 text-sm grid gap-1"><div className="flex justify-between"><span>نرخ کل کارمزد رفت‌وبرگشت</span><strong>{faNumber(tradeRate)}٪</strong></div><div className="flex justify-between"><span>{tradeSide==="buy"?"کارمزد کل خرید + فروش که اکنون به بهای تمام‌شده اضافه می‌شود":"کارمزد مجدد هنگام فروش"}</span><strong>{money(estimatedFee)} تومان</strong></div><div className="text-[11px] text-muted-foreground">{tradeSide==="buy"?"کل کارمزد خرید و فروش از همین ابتدا در بهای تمام‌شده لحاظ می‌شود؛ هنگام فروش دوباره کسر نخواهد شد.":"کارمزد رفت‌وبرگشت قبلاً در زمان خرید به بهای تمام‌شده اضافه شده است؛ برای جلوگیری از دوباره‌شماری، هنگام فروش صفر است."}{tradeRate===0?" نرخ تنظیم‌شده صفر است؛ آن را در تنظیمات بررسی کنید.":""}</div></div>
          <Field label="تاریخ معامله"><PersianDatePicker value={tradeDraft.transactionDate} onChange={value=>setTradeDraft({...tradeDraft,transactionDate:value})} required/></Field>
          <Field label="شرح"><input className="form-input" value={tradeDraft.description} onChange={e=>setTradeDraft({...tradeDraft,description:e.target.value})}/></Field>
          <Button type="submit" disabled={busy || (tradeSide==="buy" && (!selectedTradeInstrument?.symbol || !selectedTradeInstrument?.name))}>{busy ? "در حال ثبت..." : tradeSide==="buy" ? "ثبت خرید" : "ثبت فروش"}</Button>
        </form>}
        {dialog==="asset" && <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void run(async()=>createAssetFn({data:{...asset,symbol:asset.type==="gold"?asset.name:asset.symbol,externalSymbol:asset.externalSymbol,unit:asset.type==="gold"?"گرم":asset.unit,purity:asset.type==="gold"?clean(asset.purity):asset.purity}}));}}>
          <Field label="نام دارایی"><input className="form-input" required minLength={2} value={asset.name} onChange={e=>setAsset({...asset,name:e.target.value})}/></Field>
          {asset.type!=="gold"&&<Field label="نوع"><select className="form-input" value={asset.type} onChange={e=>setAsset({...asset,type:e.target.value as keyof typeof assetTypes,unit:units[e.target.value as keyof typeof units],coinKind:"",fundMarket:"",priceBasis:"nav_redeem"})}>{(selectedGroup==="coin"?["coin"]:selectedGroup==="currency"?["currency","crypto"]:["stock","fund"]).map(v=><option key={v} value={v}>{assetTypes[v as keyof typeof assetTypes]}</option>)}</select></Field>}
          {asset.type==="coin"&&<Field label="نوع سکه"><select className="form-input" required value={asset.coinKind} onChange={e=>setAsset({...asset,coinKind:e.target.value as typeof asset.coinKind})}><option value="">انتخاب نوع سکه</option><option value="full">تمام</option><option value="half">نیم</option><option value="quarter">ربع</option><option value="gram">گرمی</option></select></Field>}
          {asset.type==="fund"&&<>
            <Field label="نوع صندوق"><select className="form-input" required value={asset.fundMarket} onChange={e=>setAsset({...asset,fundMarket:e.target.value as typeof asset.fundMarket})}><option value="">انتخاب نوع صندوق</option><option value="listed">بورسی</option><option value="unlisted">غیربورسی</option></select></Field>
            <Field label="مبنای NAV"><select className="form-input" value={asset.priceBasis} onChange={e=>setAsset({...asset,priceBasis:e.target.value as typeof asset.priceBasis})}><option value="nav_redeem">NAV ابطال (پیش‌فرض ارزش فروش)</option><option value="nav_issue">NAV صدور</option><option value="nav_statistical">NAV آماری</option></select></Field>
          </>}
          {asset.type==="gold" ? <><div className="rounded-md bg-muted/40 px-3 py-2 text-sm text-muted-foreground">قیمت روز این قلم به‌صورت خودکار بر اساس عیار دریافت می‌شود.</div><Field label="عیار (اجباری)"><select className="form-input" required value={asset.purity} onChange={e=>setAsset({...asset,purity:e.target.value})}><option value="">انتخاب عیار</option><option value="18">۱۸</option><option value="24">۲۴</option></select></Field></> : (asset.type==="currency" || asset.type==="crypto") ? <><Field label="شناسه قیمت در Iran Market"><input className="form-input" required value={asset.externalSymbol} onChange={e=>setAsset({...asset,externalSymbol:e.target.value.trim().toUpperCase()})} placeholder="مثلاً USD_IRR_FREE"/></Field><Field label="واحد"><input className="form-input" required value={asset.unit} onChange={e=>setAsset({...asset,unit:e.target.value})} placeholder="مثلاً $، ₮، ₺ یا €"/></Field></> : <><Field label="نماد (اختیاری)"><input className="form-input" value={asset.symbol} onChange={e=>setAsset({...asset,symbol:e.target.value})}/></Field><Field label="واحد"><input className="form-input" required value={asset.unit} onChange={e=>setAsset({...asset,unit:e.target.value})}/></Field></>}
          <Submit busy={busy}/>
        </form>}
        {dialog==="operation" && (installmentId
          ? <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void run(()=>payDebtInstallmentFn({data:{installmentId, ...payment}}));}}>
              <Field label="حساب پرداخت/دریافت"><select className="form-input" required value={payment.accountId} onChange={e=>setPayment({...payment,accountId:e.target.value})}>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
              <Field label="تاریخ"><PersianDatePicker value={payment.transactionDate} onChange={value=>setPayment({...payment,transactionDate:value})} required /></Field>
              <Submit busy={busy}/>
            </form>
          : <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void run(()=>recordAssetOperationFn({data:{...operation,quantity:clean(operation.quantity),unitPrice:portfolio.assets.find(a=>a.id===assetId)?.type==="stock"?(Number(clean(operation.unitPrice))/10).toString():clean(operation.unitPrice),fee:clean(operation.fee),assetId}}));}}>
              <Field label={portfolio.assets.find(a=>a.id===assetId)?.type==="stock" ? "حساب کارگزاری" : "حساب تسویه"}><select className="form-input" required value={operation.accountId} onChange={e=>setOperation({...operation,accountId:e.target.value})}>{accounts.filter(a=>portfolio.assets.find(x=>x.id===assetId)?.type==="stock" ? a.isBrokerage : !a.isBrokerage).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
              <Field label="مقدار"><input className="form-input" required inputMode="decimal" value={operation.quantity} onChange={e=>setOperation({...operation,quantity:e.target.value})}/></Field>
              <Field label={portfolio.assets.find(a=>a.id===assetId)?.type==="stock"?"قیمت هر سهم (ریال)":"قیمت هر واحد (تومان)"}><input className="form-input" required inputMode="numeric" value={operation.unitPrice} onChange={e=>setOperation({...operation,unitPrice:e.target.value})}/></Field>
              {portfolio.assets.find(a=>a.id===assetId)?.type!=="coin" && <Field label="کارمزد (تومان، قابل اصلاح)"><input className="form-input" inputMode="numeric" value={operation.fee} onChange={e=>setOperation({...operation,fee:e.target.value})}/></Field>}
              <Field label="تاریخ"><PersianDatePicker value={operation.transactionDate} onChange={value=>setOperation({...operation,transactionDate:value})} required /></Field>
              <Field label="شرح"><input className="form-input" value={operation.description} onChange={e=>setOperation({...operation,description:e.target.value})}/></Field>
              <Submit busy={busy}/>
            </form>
        )}
        {dialog==="price" && <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void run(()=>recordAssetPriceFn({data:{assetId,price:clean(price)}}));}}><Field label="قیمت روز هر واحد (تومان)"><input className="form-input" required value={price} onChange={e=>setPrice(e.target.value)}/></Field><Submit busy={busy}/></form>}
        {dialog==="debt" && <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void run(()=>createDebtFn({data:{...debt,totalAmount:clean(debt.totalAmount)}}));}}><Field label="عنوان"><input className="form-input" required minLength={2} value={debt.title} onChange={e=>setDebt({...debt,title:e.target.value})}/></Field><Field label="طرف حساب"><input className="form-input" value={debt.personName} onChange={e=>setDebt({...debt,personName:e.target.value})}/></Field><Field label="مبلغ (تومان)"><input className="form-input" required value={debt.totalAmount} onChange={e=>setDebt({...debt,totalAmount:e.target.value})}/></Field><Field label="تاریخ سررسید"><PersianDatePicker value={debt.dueDate} onChange={value=>setDebt({...debt,dueDate:value})} required /></Field><Field label="توضیحات"><input className="form-input" value={debt.description} onChange={e=>setDebt({...debt,description:e.target.value})}/></Field><Submit busy={busy}/></form>}
        {dialog==="installment" && <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void run(()=>addDebtInstallmentFn({data:{...installment,debtId,amount:clean(installment.amount)}}));}}><Field label="مبلغ قسط (تومان)"><input className="form-input" required value={installment.amount} onChange={e=>setInstallment({...installment,amount:e.target.value})}/></Field><Field label="سررسید"><PersianDatePicker value={installment.dueDate} onChange={value=>setInstallment({...installment,dueDate:value})} required /></Field><Field label="توضیحات"><input className="form-input" value={installment.description} onChange={e=>setInstallment({...installment,description:e.target.value})}/></Field><Submit busy={busy}/></form>}
        {error&&<p className="form-error" role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  </div>;
}
function ProfitLine({value}:{value:number}) { const positive = value > 0; const negative = value < 0; return <p className={`mt-2 text-xs font-semibold tabular-nums ${positive ? "text-income" : negative ? "text-expense" : "text-muted-foreground"}`}>{positive ? "سود" : negative ? "زیان" : "بدون سود و زیان"}{value !== 0 ? `: ${money(Math.abs(value))} تومان` : ""}</p>; }
function Summary({label,value}:{label:string;value:string}) { return <div className="metric rounded-xl border p-3"><span className="text-xs text-muted-foreground">{label}</span><strong className="block mt-2 text-sm">{value} <small className="text-muted-foreground">تومان</small></strong></div>; }
function Empty({children}:{children:React.ReactNode}) { return <div className="empty-state">{children}</div>; }
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="form-field">{label}{children}</label>; }
function Submit({busy}:{busy:boolean}) {
  return (
    <Button type="submit" disabled={busy}>
      {busy ? "در حال ثبت..." : "ثبت"}
    </Button>
  );
}