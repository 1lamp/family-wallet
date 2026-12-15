import { and, asc, desc, eq, gte, like, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "@/lib/db";
import {
  accounts, assetPrices, assetTransactions, assets, categories, debtInstallments,
  debts, familyMembers, transactions,
} from "@/lib/db/schema";
import { getAssetsDebtsSnapshot } from "./assets-debts.server";

const dateKey = (value: Date | string | null | undefined): string => {
  if (value == null || value === "") return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
};
const monthKey = (value: Date) => value.getFullYear()+"-"+String(value.getMonth()+1).padStart(2,"0");
const monthStart = (month: string) => month+"-01";
const monthEnd = (month: string) => {
  const parts = month.split("-").map(Number);
  const year = parts[0] ?? 2000;
  const monthNumber = parts[1] ?? 1;
  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
};
const dateValue = (value: string): Date => new Date(`${value}T00:00:00.000Z`);
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export type ReportPeriod = { mode: "month"|"year"; year: number; month: number };

export async function getFinancialReports(input: ReportPeriod) {
  const periodStart = input.mode === "month"
    ? monthStart(input.year+"-"+String(input.month).padStart(2,"0"))
    : input.year+"-01-01";
  const periodEnd = input.mode === "month"
    ? monthEnd(input.year+"-"+String(input.month).padStart(2,"0"))
    : input.year+"-12-31";

  const [summaryRows, categoryRows, accountRows, categoryOptions, portfolio] = await Promise.all([
    db.select({
      month: sql<string>`DATE_FORMAT(${transactions.transactionDate}, '%Y-%m')`,
      income: sql<string>`SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END)`,
      expense: sql<string>`SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END)`,
    }).from(transactions)
      .where(and(gte(transactions.transactionDate,dateValue(periodStart)),lte(transactions.transactionDate,dateValue(periodEnd))))
      .groupBy(sql`DATE_FORMAT(${transactions.transactionDate}, '%Y-%m')`)
      .orderBy(sql`DATE_FORMAT(${transactions.transactionDate}, '%Y-%m')`),
    db.select({
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      type: transactions.type,
      total: sql<string>`SUM(${transactions.amount})`,
    }).from(transactions)
      .leftJoin(categories,eq(transactions.categoryId,categories.id))
      .where(and(gte(transactions.transactionDate,dateValue(periodStart)),lte(transactions.transactionDate,dateValue(periodEnd)),or(eq(transactions.type,"income"),eq(transactions.type,"expense"))))
      .groupBy(transactions.categoryId,categories.name,transactions.type)
      .orderBy(desc(sql`SUM(${transactions.amount})`)),
    db.select({
      id: accounts.id, name: accounts.name, initialBalance: accounts.initialBalance,
      type: transactions.type, amount: transactions.amount,
      fromAccountId: transactions.fromAccountId, toAccountId: transactions.toAccountId,
    }).from(accounts)
      .leftJoin(transactions,and(or(eq(transactions.fromAccountId,accounts.id),eq(transactions.toAccountId,accounts.id)),gte(transactions.transactionDate,dateValue(periodStart)),lte(transactions.transactionDate,dateValue(periodEnd))))
      .orderBy(asc(accounts.name)),
    db.select({id:categories.id,name:categories.name}).from(categories).where(eq(categories.isActive,true)).orderBy(asc(categories.name)),
    getAssetsDebtsSnapshot(),
  ]);

  const months = input.mode === "year"
    ? Array.from({length:12},(_,i)=>input.year+"-"+String(i+1).padStart(2,"0"))
    : [input.year+"-"+String(input.month).padStart(2,"0")];
  const summaryByMonth = new Map(summaryRows.map(row=>[row.month,{income:Number(row.income??0),expense:Number(row.expense??0)}]));
  const trend = months.map(month=>{
    const row=summaryByMonth.get(month)??{income:0,expense:0};
    return {month,label:new Intl.DateTimeFormat("fa-IR-u-ca-persian",{month:"short"}).format(new Date(Number(month.slice(0,4)),Number(month.slice(5,7))-1,15)),income:row.income,expense:row.expense,net:row.income-row.expense};
  });
  const income = trend.reduce((sum,row)=>sum+row.income,0);
  const expense = trend.reduce((sum,row)=>sum+row.expense,0);
  const accountMap = new Map<string,{id:string;name:string;income:number;expense:number;transferIn:number;transferOut:number;assetBuy:number;assetSell:number;adjustmentIn:number;adjustmentOut:number}>();
  for (const row of accountRows) {
    let item=accountMap.get(row.id);
    if(!item){item={id:row.id,name:row.name,income:0,expense:0,transferIn:0,transferOut:0,assetBuy:0,assetSell:0,adjustmentIn:0,adjustmentOut:0};accountMap.set(row.id,item);}
    const amount=Number(row.amount??0);
    if(row.type==="income"&&row.toAccountId===row.id)item.income+=amount;
    else if(row.type==="expense"&&row.fromAccountId===row.id)item.expense+=amount;
    else if(row.type==="transfer"){if(row.fromAccountId===row.id)item.transferOut+=amount;if(row.toAccountId===row.id)item.transferIn+=amount;}
    else if(row.type==="asset_buy"&&row.fromAccountId===row.id)item.assetBuy+=amount;
    else if(row.type==="asset_sell"&&row.toAccountId===row.id)item.assetSell+=amount;
    else if(row.type==="adjustment"){if(row.fromAccountId===row.id)item.adjustmentOut+=amount;if(row.toAccountId===row.id)item.adjustmentIn+=amount;}
  }
  const accountActivity=[...accountMap.values()].map(item=>({...item,netMovement:item.income-item.expense+item.transferIn-item.transferOut-item.assetBuy+item.assetSell+item.adjustmentIn-item.adjustmentOut}));
  return {
    period:{start:periodStart,end:periodEnd,mode:input.mode,year:input.year,month:input.month},
    totals:{income:round(income),expense:round(expense),net:round(income-expense),savingRate:income>0?round((income-expense)/income*100):0},
    trend,
    categories:categoryRows.map(row=>({categoryId:row.categoryId,categoryName:row.categoryName??"بدون دسته‌بندی",type:row.type,total:Number(row.total??0)})),
    categoryOptions,
    accounts:accountActivity,
    investments:{assets:portfolio.assets.map(asset=>({id:asset.id,name:asset.name,type:asset.type,quantity:asset.quantity,unit:asset.unit,costBasis:asset.costBasis,currentValue:asset.currentValue,realized:asset.realized,unrealized:asset.unrealized,profit:asset.realized+asset.unrealized})),totals:{costBasis:portfolio.totals.assetCost,currentValue:portfolio.totals.assetValue,realized:portfolio.totals.realized,unrealized:portfolio.totals.unrealized,profit:portfolio.totals.realized+portfolio.totals.unrealized}},
    netWorth:await getNetWorthTrend(),
  };
}

async function getNetWorthTrend() {
  const now=new Date();
  const months=Array.from({length:12},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-(11-i),1);return monthKey(d);});
  const end=monthEnd(months[months.length-1] ?? monthKey(now));
  const [accountRows,ledgerRows,assetRows,operationRows,priceRows,debtRows,paymentRows]=await Promise.all([
    db.select({id:accounts.id,initialBalance:accounts.initialBalance,createdAt:accounts.createdAt}).from(accounts),
    db.select({type:transactions.type,amount:transactions.amount,fromAccountId:transactions.fromAccountId,toAccountId:transactions.toAccountId,transactionDate:transactions.transactionDate}).from(transactions).where(lte(transactions.transactionDate,dateValue(end))).orderBy(asc(transactions.transactionDate)),
    db.select({id:assets.id,createdAt:assets.createdAt}).from(assets),
    db.select({assetId:assetTransactions.assetId,type:assetTransactions.type,quantity:assetTransactions.quantity,unitPrice:assetTransactions.unitPrice,fee:assetTransactions.fee,transactionDate:assetTransactions.transactionDate,createdAt:assetTransactions.createdAt}).from(assetTransactions).where(lte(assetTransactions.transactionDate,dateValue(end))).orderBy(asc(assetTransactions.transactionDate),asc(assetTransactions.createdAt)),
    db.select({assetId:assetPrices.assetId,price:assetPrices.price,recordedAt:assetPrices.recordedAt}).from(assetPrices).orderBy(asc(assetPrices.recordedAt)),
    db.select({id:debts.id,type:debts.type,totalAmount:debts.totalAmount,startDate:debts.startDate,status:debts.status}).from(debts),
    db.select({debtId:debtInstallments.debtId,amount:debtInstallments.amount,transactionDate:transactions.transactionDate}).from(debtInstallments).innerJoin(transactions,eq(debtInstallments.ledgerTransactionId,transactions.id)).where(lte(transactions.transactionDate,dateValue(end))).orderBy(asc(transactions.transactionDate)),
  ]);
  const result=months.map(month=>{
    const cutoff=monthEnd(month);
    const balances=new Map(accountRows.filter(a=>dateKey(a.createdAt)<=cutoff).map(a=>[a.id,Number(a.initialBalance)]));
    for(const row of ledgerRows){
      if(dateKey(row.transactionDate)>cutoff)continue;
      const amount=Number(row.amount);
      if(row.type==="income"&&row.toAccountId)balances.set(row.toAccountId,(balances.get(row.toAccountId)??0)+amount);
      else if(row.type==="expense"&&row.fromAccountId)balances.set(row.fromAccountId,(balances.get(row.fromAccountId)??0)-amount);
      else if(row.type==="transfer"){if(row.fromAccountId)balances.set(row.fromAccountId,(balances.get(row.fromAccountId)??0)-amount);if(row.toAccountId)balances.set(row.toAccountId,(balances.get(row.toAccountId)??0)+amount);}
      else if((row.type==="asset_buy"||row.type==="adjustment")&&row.fromAccountId)balances.set(row.fromAccountId,(balances.get(row.fromAccountId)??0)-amount);
      else if((row.type==="asset_sell"||row.type==="adjustment")&&row.toAccountId)balances.set(row.toAccountId,(balances.get(row.toAccountId)??0)+amount);
    }
    const cash=[...balances.values()].reduce((sum,value)=>sum+value,0);
    let assetValue=0;
    for(const asset of assetRows){
      if(dateKey(asset.createdAt)>cutoff)continue;
      let quantity=0,basis=0;
      for(const op of operationRows){
        if(op.assetId!==asset.id||dateKey(op.transactionDate)>cutoff)continue;
        const q=Number(op.quantity),gross=q*Number(op.unitPrice),fee=Number(op.fee);
        if(op.type==="buy"){quantity+=q;basis+=gross+fee;}
        else if(quantity>0){const average=basis/quantity;basis-=average*q;quantity-=q;}
      }
      let price:number|null=null;
      for(const p of priceRows){if(p.assetId===asset.id&&dateKey(p.recordedAt)<=cutoff)price=Number(p.price);}
      assetValue+=quantity*(price??(quantity>0?basis/quantity:0));
    }
    let payable=0,receivable=0;
    for(const debt of debtRows){
      if(debt.status==="cancelled"||dateKey(debt.startDate)>cutoff)continue;
      const paid=paymentRows.filter(row=>row.debtId===debt.id&&dateKey(row.transactionDate)<=cutoff).reduce((sum,row)=>sum+Number(row.amount),0);
      const remaining=Math.max(0,Number(debt.totalAmount)-paid);
      if(debt.type==="payable")payable+=remaining;else receivable+=remaining;
    }
    return {month,label:new Intl.DateTimeFormat("fa-IR-u-ca-persian",{month:"short",year:"2-digit"}).format(new Date(Number(month.slice(0,4)),Number(month.slice(5,7))-1,15)),cash:round(cash),assets:round(assetValue),receivable:round(receivable),payable:round(payable),netWorth:round(cash+assetValue+receivable-payable)};
  });
  return result;
}

export type AdvancedTransactionFilters = {
  query?: string | undefined; type?: string | undefined; accountId?: string | undefined; categoryId?: string | undefined;
  fromDate?: string | undefined; toDate?: string | undefined; page?: number | undefined; pageSize?: number | undefined;
};

export async function searchAdvancedTransactions(filters:AdvancedTransactionFilters) {
  const fromAccount=alias(accounts,"search_from_account");
  const toAccount=alias(accounts,"search_to_account");
  const conditions=[];
  if(filters.type&&filters.type!=="all")conditions.push(eq(transactions.type,filters.type as "income"|"expense"|"transfer"|"adjustment"|"asset_buy"|"asset_sell"));
  if(filters.accountId)conditions.push(or(eq(transactions.fromAccountId,filters.accountId),eq(transactions.toAccountId,filters.accountId))!);
  if(filters.categoryId)conditions.push(eq(transactions.categoryId,filters.categoryId));
  if(filters.fromDate)conditions.push(gte(transactions.transactionDate,dateValue(filters.fromDate)));
  if(filters.toDate)conditions.push(lte(transactions.transactionDate,dateValue(filters.toDate)));
  const term=filters.query?.trim();
  if(term){
    const pattern="%"+term+"%";
    conditions.push(or(like(transactions.description,pattern),like(categories.name,pattern),like(familyMembers.name,pattern),like(fromAccount.name,pattern),like(toAccount.name,pattern),like(assets.name,pattern))!);
  }
  const where=conditions.length?and(...conditions):undefined;
  const page=Math.max(1,Math.floor(filters.page??1));
  const pageSize=Math.min(50,Math.max(10,Math.floor(filters.pageSize??25)));
  const [rows,countRows]=await Promise.all([
    db.select({
      id:transactions.id,type:transactions.type,amount:transactions.amount,description:transactions.description,
      transactionDate:transactions.transactionDate,fromAccountId:transactions.fromAccountId,toAccountId:transactions.toAccountId,
      fromAccountName:fromAccount.name,toAccountName:toAccount.name,categoryId:transactions.categoryId,
      category:categories.name,actor:familyMembers.name,assetName:assets.name,
    }).from(transactions)
      .leftJoin(fromAccount,eq(transactions.fromAccountId,fromAccount.id))
      .leftJoin(toAccount,eq(transactions.toAccountId,toAccount.id))
      .leftJoin(categories,eq(transactions.categoryId,categories.id))
      .leftJoin(familyMembers,eq(transactions.performedById,familyMembers.id))
      .leftJoin(assetTransactions,eq(assetTransactions.ledgerTransactionId,transactions.id))
      .leftJoin(assets,eq(assetTransactions.assetId,assets.id))
      .where(where).orderBy(desc(transactions.transactionDate),desc(transactions.createdAt))
      .limit(pageSize).offset((page-1)*pageSize),
    db.select({count:sql<number>`count(*)`}).from(transactions)
      .leftJoin(fromAccount,eq(transactions.fromAccountId,fromAccount.id))
      .leftJoin(toAccount,eq(transactions.toAccountId,toAccount.id))
      .leftJoin(categories,eq(transactions.categoryId,categories.id))
      .leftJoin(familyMembers,eq(transactions.performedById,familyMembers.id))
      .leftJoin(assetTransactions,eq(assetTransactions.ledgerTransactionId,transactions.id))
      .leftJoin(assets,eq(assetTransactions.assetId,assets.id))
      .where(where),
  ]);
  const total=Number(countRows[0]?.count??0);
  return {rows:rows.map(row=>({...row,amount:String(row.amount),transactionDate:dateKey(row.transactionDate)})),total,page,pageSize,pages:Math.max(1,Math.ceil(total/pageSize))};
}
