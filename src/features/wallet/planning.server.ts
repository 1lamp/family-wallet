import { and, asc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, budgets, categories, familyMembers, recurringExpenses, savingsGoals, transactions } from "@/lib/db/schema";

type PlanningTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const id = () => crypto.randomUUID();
const dateValue = (value: string): Date => new Date(`${value}T00:00:00.000Z`);
const dateKey = (value: Date | string | null | undefined) => {
  if (!value) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value).match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
};
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const monthKey = (date = todayKey()) => date.slice(0, 7);
const validMoney = (value: string) => Number.isFinite(Number(value)) && Number(value) > 0;
const nextDate = (date: string, frequency: "monthly"|"weekly"|"yearly") => {
  const parts = date.split("-").map(Number);
  const y = parts[0] ?? Number.NaN;
  const m = parts[1] ?? Number.NaN;
  const d = parts[2] ?? Number.NaN;
  if (![y, m, d].every(Number.isFinite) || m < 1 || m > 12 || d < 1 || d > 31) {
    throw new Error("تاریخ هزینه دوره‌ای معتبر نیست.");
  }
  let next: Date;
  if (frequency === "monthly") {
    const targetMonth = m;
    const lastDay = new Date(Date.UTC(y, targetMonth + 1, 0)).getUTCDate();
    next = new Date(Date.UTC(y, targetMonth, Math.min(d, lastDay)));
  } else if (frequency === "weekly") next = new Date(Date.UTC(y, m-1, d+7));
  else {
    const lastDay = new Date(Date.UTC(y+1, m, 0)).getUTCDate();
    next = new Date(Date.UTC(y+1, m-1, Math.min(d,lastDay)));
  }
  return next.toISOString().slice(0,10);
};

export async function getPlanningSnapshot() {
  const month = monthKey();
  const monthParts = month.split("-").map(Number);
  const year = monthParts[0] ?? new Date().getFullYear();
  const monthNumber = monthParts[1] ?? new Date().getMonth() + 1;
  const end = dateValue(new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10));
  const [budgetRows, goalRows, recurringRows, spentRows] = await Promise.all([
    db.select({id:budgets.id,categoryId:budgets.categoryId,categoryName:categories.name,amount:budgets.amount,month:budgets.month})
      .from(budgets).innerJoin(categories,eq(budgets.categoryId,categories.id)).orderBy(asc(budgets.month),asc(categories.name)),
    db.select().from(savingsGoals).orderBy(asc(savingsGoals.createdAt)),
    db.select({id:recurringExpenses.id,title:recurringExpenses.title,amount:recurringExpenses.amount,frequency:recurringExpenses.frequency,nextDueDate:recurringExpenses.nextDueDate,isActive:recurringExpenses.isActive,accountId:recurringExpenses.accountId,accountName:accounts.name,categoryId:recurringExpenses.categoryId,categoryName:categories.name})
      .from(recurringExpenses).innerJoin(accounts,eq(recurringExpenses.accountId,accounts.id)).leftJoin(categories,eq(recurringExpenses.categoryId,categories.id)).where(eq(recurringExpenses.isActive,true)).orderBy(asc(recurringExpenses.nextDueDate)),
    db.select({categoryId:transactions.categoryId,transactionDate:transactions.transactionDate,total:transactions.amount})
      .from(transactions).where(and(eq(transactions.type,"expense"),gte(transactions.transactionDate,dateValue("2000-01-01")),lt(transactions.transactionDate,end))),
  ]);
  const spent = new Map<string,number>();
  for (const row of spentRows) {
    const key=(row.categoryId ?? "")+":"+dateKey(row.transactionDate).slice(0,7);
    spent.set(key,(spent.get(key) ?? 0)+Number(row.total ?? 0));
  }
  return {
    month,
    budgets: budgetRows.map(row=>({ ...row, amount:String(row.amount), spent:spent.get(row.categoryId+":"+row.month) ?? 0, remaining:Number(row.amount)-(spent.get(row.categoryId+":"+row.month) ?? 0) })),
    goals: goalRows.map(row=>({ ...row, targetAmount:String(row.targetAmount), currentAmount:String(row.currentAmount), targetDate:dateKey(row.targetDate), progress:Math.min(100,Number(row.targetAmount)>0?Number(row.currentAmount)/Number(row.targetAmount)*100:0) })),
    recurring: recurringRows.map(row=>({ ...row, amount:String(row.amount), nextDueDate:dateKey(row.nextDueDate) })),
  };
}

async function ensureExpenseCategory(tx: PlanningTransaction, name: string) {
  const clean = name.trim();
  if (!clean) return null;
  const [found] = await tx.select({id:categories.id}).from(categories).where(and(eq(categories.name,clean),eq(categories.type,"expense"))).limit(1);
  if (found) return found.id;
  const categoryId=id();
  await tx.insert(categories).values({id:categoryId,name:clean,type:"expense",isActive:true});
  return categoryId;
}

export async function saveBudget(input:{category:string;month:string;amount:string}) {
  const monthNumber=Number(input.month.slice(5,7));
  if (!validMoney(input.amount) || !/^\d{4}-\d{2}$/.test(input.month) || monthNumber<1 || monthNumber>12) throw new Error("ماه یا مبلغ بودجه معتبر نیست.");
  await db.transaction(async tx=>{
    const categoryId=await ensureExpenseCategory(tx,input.category);
    if (!categoryId) throw new Error("نام دسته‌بندی را وارد کنید.");
    const [existing]=await tx.select({id:budgets.id}).from(budgets).where(and(eq(budgets.categoryId,categoryId),eq(budgets.month,input.month))).limit(1);
    if (existing) await tx.update(budgets).set({amount:input.amount}).where(eq(budgets.id,existing.id));
    else await tx.insert(budgets).values({id:id(),categoryId,month:input.month,amount:input.amount});
  });
  return {success:true};
}

export async function createSavingsGoal(input:{title:string;targetAmount:string;currentAmount:string;targetDate:string}) {
  if (!validMoney(input.targetAmount) || Number(input.currentAmount)<0 || Number(input.currentAmount)>Number(input.targetAmount)) throw new Error("مبالغ هدف پس‌انداز معتبر نیست.");
  await db.insert(savingsGoals).values({id:id(),title:input.title.trim(),targetAmount:input.targetAmount,currentAmount:input.currentAmount||"0",targetDate:input.targetDate ? dateValue(input.targetDate) : null,status:Number(input.currentAmount)>=Number(input.targetAmount)?"completed":"active"});
  return {success:true};
}

export async function contributeToGoal(input:{goalId:string;amount:string}) {
  if (!validMoney(input.amount)) throw new Error("مبلغ واریز باید بیشتر از صفر باشد.");
  const [goal]=await db.select().from(savingsGoals).where(eq(savingsGoals.id,input.goalId)).limit(1);
  if (!goal || goal.status==="paused") throw new Error("هدف فعال پیدا نشد.");
  const next=Number(goal.currentAmount)+Number(input.amount);
  await db.update(savingsGoals).set({currentAmount:next.toFixed(2),status:next>=Number(goal.targetAmount)?"completed":"active"}).where(eq(savingsGoals.id,input.goalId));
  return {success:true};
}

export async function createRecurringExpense(input:{title:string;amount:string;accountId:string;category:string;frequency:"monthly"|"weekly"|"yearly";nextDueDate:string}) {
  if (!validMoney(input.amount) || !/^\d{4}-\d{2}-\d{2}$/.test(input.nextDueDate)) throw new Error("مبلغ یا تاریخ هزینه دوره‌ای معتبر نیست.");
  await db.transaction(async tx=>{
    const [account]=await tx.select({id:accounts.id}).from(accounts).where(and(eq(accounts.id,input.accountId),eq(accounts.isActive,true))).limit(1);
    if (!account) throw new Error("حساب انتخاب‌شده فعال نیست.");
    const categoryId=await ensureExpenseCategory(tx,input.category);
    await tx.insert(recurringExpenses).values({id:id(),title:input.title.trim(),amount:input.amount,accountId:input.accountId,categoryId,frequency:input.frequency,nextDueDate:dateValue(input.nextDueDate),isActive:true});
  });
  return {success:true};
}

export async function payRecurringExpense(input:{id:string;performedBy:string}) {
  await db.transaction(async tx=>{
    const [row]=await tx.select().from(recurringExpenses).where(eq(recurringExpenses.id,input.id)).limit(1);
    if (!row || !row.isActive) throw new Error("هزینه دوره‌ای فعال پیدا نشد.");
    const [account]=await tx.select({id:accounts.id}).from(accounts).where(and(eq(accounts.id,row.accountId),eq(accounts.isActive,true))).limit(1);
    if (!account) throw new Error("حساب پرداخت غیرفعال است؛ حساب فعال دیگری برای این هزینه تعریف کنید.");
    const actorName=input.performedBy.trim();
    if (actorName.length<2) throw new Error("نام ثبت‌کننده را وارد کنید.");
    const ledgerId=id();
    const [member]=await tx.select({id:familyMembers.id}).from(familyMembers).where(and(eq(familyMembers.name,actorName),eq(familyMembers.isActive,true))).limit(1);
    const actorId=member?.id ?? id();
    if (!member) await tx.insert(familyMembers).values({id:actorId,name:actorName,isActive:true});
    await tx.insert(transactions).values({id:ledgerId,type:"expense",amount:String(row.amount),fromAccountId:row.accountId,categoryId:row.categoryId,performedById:actorId,description:row.title,transactionDate:dateValue(todayKey())});
    await tx.update(recurringExpenses).set({nextDueDate:dateValue(nextDate(dateKey(row.nextDueDate),row.frequency))}).where(eq(recurringExpenses.id,row.id));
  });
  return {success:true};
}

export async function archiveRecurringExpense(idValue:string) {
  await db.update(recurringExpenses).set({isActive:false}).where(eq(recurringExpenses.id,idValue));
  return {success:true};
}
