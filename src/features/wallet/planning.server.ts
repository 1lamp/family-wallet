import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, budgets, categories, recurringExpenses, recurringExpenseInstallments, savingsGoals, transactions } from "@/lib/db/schema";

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
    db.select({id:recurringExpenses.id,title:recurringExpenses.title,personName:recurringExpenses.personName,installmentCount:recurringExpenses.installmentCount,amount:recurringExpenses.amount,frequency:recurringExpenses.frequency,nextDueDate:recurringExpenses.nextDueDate,isActive:recurringExpenses.isActive,accountId:recurringExpenses.accountId,accountName:accounts.name,categoryId:recurringExpenses.categoryId,categoryName:categories.name})
      .from(recurringExpenses).innerJoin(accounts,eq(recurringExpenses.accountId,accounts.id)).leftJoin(categories,eq(recurringExpenses.categoryId,categories.id)).orderBy(asc(recurringExpenses.nextDueDate)),
    db.select({categoryId:transactions.categoryId,transactionDate:transactions.transactionDate,total:transactions.amount})
      .from(transactions).where(and(eq(transactions.type,"expense"),gte(transactions.transactionDate,dateValue("2000-01-01")),lt(transactions.transactionDate,end))),
  ]);
  const spent = new Map<string,number>();
  for (const row of spentRows) {
    const key=(row.categoryId ?? "")+":"+dateKey(row.transactionDate).slice(0,7);
    spent.set(key,(spent.get(key) ?? 0)+Number(row.total ?? 0));
  }
  const installmentRows = await db.select().from(recurringExpenseInstallments).orderBy(asc(recurringExpenseInstallments.dueDate), asc(recurringExpenseInstallments.installmentNumber));
  const installmentViews = installmentRows.map(row => ({ ...row, amount: String(row.amount), dueDate: dateKey(row.dueDate), status: row.status === "paid" ? "paid" : dateKey(row.dueDate) < todayKey() ? "overdue" : "pending" }));
  return {
    month,
    budgets: budgetRows.map(row=>({ ...row, amount:String(row.amount), spent:spent.get(row.categoryId+":"+row.month) ?? 0, remaining:Number(row.amount)-(spent.get(row.categoryId+":"+row.month) ?? 0) })),
    goals: goalRows.map(row=>({ ...row, targetAmount:String(row.targetAmount), currentAmount:String(row.currentAmount), targetDate:dateKey(row.targetDate), progress:Math.min(100,Number(row.targetAmount)>0?Number(row.currentAmount)/Number(row.targetAmount)*100:0) })),
    recurring: recurringRows.map(row=>({ ...row, amount:String(row.amount), nextDueDate:dateKey(row.nextDueDate), installments: installmentViews.filter(item => item.recurringExpenseId === row.id) })),
  };
}

export async function saveBudget(input:{categoryId:string;month:string;amount:string}) {
  const monthNumber=Number(input.month.slice(5,7));
  if (!validMoney(input.amount) || !/^\d{4}-\d{2}$/.test(input.month) || monthNumber<1 || monthNumber>12) {
    throw new Error("ماه یا مبلغ بودجه معتبر نیست.");
  }
  const [category]=await db.select({id:categories.id}).from(categories)
    .where(and(eq(categories.id,input.categoryId),eq(categories.type,"expense"),eq(categories.isActive,true))).limit(1);
  if (!category) throw new Error("دسته‌بندی هزینه انتخاب‌شده فعال یا معتبر نیست.");
  const [existing]=await db.select({id:budgets.id}).from(budgets)
    .where(and(eq(budgets.categoryId,category.id),eq(budgets.month,input.month))).limit(1);
  if (existing) await db.update(budgets).set({amount:input.amount}).where(eq(budgets.id,existing.id));
  else await db.insert(budgets).values({id:id(),categoryId:category.id,month:input.month,amount:input.amount});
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

export async function createRecurringExpense(input:{title:string;personName:string;amount:string;installmentCount:number|null;accountId:string;categoryId:string|null;frequency:"monthly"|"weekly"|"yearly";nextDueDate:string}) {
  if (!validMoney(input.amount) || !/^\d{4}-\d{2}-\d{2}$/.test(input.nextDueDate) || (input.installmentCount !== null && (!Number.isInteger(input.installmentCount) || input.installmentCount < 1 || input.installmentCount > 600))) throw new Error("مبلغ، تعداد یا تاریخ تعهد معتبر نیست.");
  await db.transaction(async tx=>{
    const [account]=await tx.select({id:accounts.id}).from(accounts).where(and(eq(accounts.id,input.accountId),eq(accounts.isActive,true))).limit(1);
    if (!account) throw new Error("حساب انتخاب‌شده فعال نیست.");
    if (input.categoryId) {
      const [category]=await tx.select({id:categories.id}).from(categories).where(and(eq(categories.id,input.categoryId),eq(categories.type,"expense"),eq(categories.isActive,true))).limit(1);
      if (!category) throw new Error("دسته‌بندی هزینه انتخاب‌شده فعال یا معتبر نیست.");
    }
    const planId=id();
    await tx.insert(recurringExpenses).values({id:planId,title:input.title.trim(),personName:input.personName.trim()||null,installmentCount:input.installmentCount,amount:input.amount,accountId:input.accountId,categoryId:input.categoryId,frequency:input.frequency,nextDueDate:dateValue(input.nextDueDate),isActive:true});
    let due = input.nextDueDate;
    const rows = Array.from({length:input.installmentCount ?? 120},(_,index)=>{ if(index>0) due=nextDate(due,input.frequency); return {id:id(),recurringExpenseId:planId,installmentNumber:index+1,amount:input.amount,dueDate:dateValue(due),status:"pending" as const}; });
    if(rows.length) await tx.insert(recurringExpenseInstallments).values(rows);
  });
  return {success:true};
}

export async function updateRecurringInstallment(input:{id:string;amount:string;scope:"one"|"future"}) {
  if (!validMoney(input.amount)) throw new Error("مبلغ قسط باید بیشتر از صفر باشد.");
  await db.transaction(async tx=>{
    const [selected]=await tx.select().from(recurringExpenseInstallments).where(eq(recurringExpenseInstallments.id,input.id)).limit(1);
    if(!selected || selected.status==="paid") throw new Error("فقط قسط پرداخت‌نشده قابل ویرایش است.");
    const filters = input.scope==="one"
      ? and(eq(recurringExpenseInstallments.id,selected.id),eq(recurringExpenseInstallments.status,"pending"))
      : and(eq(recurringExpenseInstallments.recurringExpenseId,selected.recurringExpenseId),gte(recurringExpenseInstallments.installmentNumber,selected.installmentNumber),eq(recurringExpenseInstallments.status,"pending"));
    await tx.update(recurringExpenseInstallments).set({amount:input.amount}).where(filters);
    if(input.scope==="future") await tx.update(recurringExpenses).set({amount:input.amount}).where(eq(recurringExpenses.id,selected.recurringExpenseId));
  });
  return {success:true};
}

export async function saveRecurringInstallments(input:{installments:Array<{id:string;amount:string}>}) {
  if (!input.installments.length || input.installments.length > 600) throw new Error("فهرست اقساط برای ذخیره معتبر نیست.");
  const ids = input.installments.map(item=>item.id);
  if (new Set(ids).size !== ids.length || input.installments.some(item=>!validMoney(item.amount))) throw new Error("مبلغ یا فهرست اقساط معتبر نیست.");
  await db.transaction(async tx=>{
    for (const item of input.installments) {
      const [row]=await tx.select().from(recurringExpenseInstallments).where(eq(recurringExpenseInstallments.id,item.id)).limit(1);
      if (!row || row.status === "paid") throw new Error("اقساط پرداخت‌شده قابل ویرایش نیستند؛ فهرست را تازه‌سازی کنید.");
      await tx.update(recurringExpenseInstallments)
        .set({amount:item.amount})
        .where(and(eq(recurringExpenseInstallments.id,item.id),eq(recurringExpenseInstallments.status,"pending")));
    }
  });
  return {success:true};
}

export async function payRecurringExpense(input:{installmentId:string;performedById:string}) {
  await db.transaction(async tx=>{
    const [row]=await tx.select().from(recurringExpenseInstallments).where(eq(recurringExpenseInstallments.id,input.installmentId)).limit(1);
    if (!row || row.status==="paid") throw new Error("این قسط قبلاً پرداخت شده یا پیدا نشد.");
    const [plan]=await tx.select().from(recurringExpenses).where(eq(recurringExpenses.id,row.recurringExpenseId)).limit(1);
    if (!plan || !plan.isActive) throw new Error("تعهد دوره‌ای فعال پیدا نشد.");
    const [account]=await tx.select({id:accounts.id}).from(accounts).where(and(eq(accounts.id,plan.accountId),eq(accounts.isActive,true))).limit(1);
    if (!account) throw new Error("حساب پرداخت غیرفعال است؛ حساب فعال دیگری برای این تعهد تعریف کنید.");
    const ledgerId=id();
    await tx.insert(transactions).values({id:ledgerId,type:"expense",amount:String(row.amount),fromAccountId:plan.accountId,categoryId:plan.categoryId,performedById:input.performedById,description:plan.title,transactionDate:dateValue(todayKey())});
    await tx.update(recurringExpenseInstallments).set({status:"paid",paidAt:new Date(),ledgerTransactionId:ledgerId}).where(eq(recurringExpenseInstallments.id,row.id));
    const [next]=await tx.select({id:recurringExpenseInstallments.id,dueDate:recurringExpenseInstallments.dueDate}).from(recurringExpenseInstallments).where(and(eq(recurringExpenseInstallments.recurringExpenseId,plan.id),eq(recurringExpenseInstallments.status,"pending"))).orderBy(asc(recurringExpenseInstallments.installmentNumber)).limit(1);
    if (plan.installmentCount === null && !next) {
      const [last] = await tx.select({installmentNumber:recurringExpenseInstallments.installmentNumber,dueDate:recurringExpenseInstallments.dueDate}).from(recurringExpenseInstallments).where(eq(recurringExpenseInstallments.recurringExpenseId,plan.id)).orderBy(desc(recurringExpenseInstallments.installmentNumber)).limit(1);
      if (last) {
        let due = dateKey(last.dueDate);
        const more = Array.from({length:120},(_,index)=>{due=nextDate(due,plan.frequency);return {id:id(),recurringExpenseId:plan.id,installmentNumber:last.installmentNumber+index+1,amount:String(plan.amount),dueDate:dateValue(due),status:"pending" as const};});
        await tx.insert(recurringExpenseInstallments).values(more);
      }
    } else if (plan.installmentCount !== null && !next) {
      await tx.update(recurringExpenses).set({isActive:false}).where(eq(recurringExpenses.id,plan.id));
    }
    const [upcoming] = await tx.select({dueDate:recurringExpenseInstallments.dueDate}).from(recurringExpenseInstallments).where(and(eq(recurringExpenseInstallments.recurringExpenseId,plan.id),eq(recurringExpenseInstallments.status,"pending"))).orderBy(asc(recurringExpenseInstallments.installmentNumber)).limit(1);
    if (upcoming) await tx.update(recurringExpenses).set({nextDueDate:upcoming.dueDate}).where(eq(recurringExpenses.id,plan.id));
    if (plan.installmentCount === null && upcoming) {
      const pending = await tx.select({id:recurringExpenseInstallments.id}).from(recurringExpenseInstallments).where(and(eq(recurringExpenseInstallments.recurringExpenseId,plan.id),eq(recurringExpenseInstallments.status,"pending")));
      if (pending.length <= 12) {
        const [last] = await tx.select({installmentNumber:recurringExpenseInstallments.installmentNumber,dueDate:recurringExpenseInstallments.dueDate}).from(recurringExpenseInstallments).where(eq(recurringExpenseInstallments.recurringExpenseId,plan.id)).orderBy(desc(recurringExpenseInstallments.installmentNumber)).limit(1);
        if (last) {
          let due = dateKey(last.dueDate);
          const more = Array.from({length:120},(_,index)=>{due=nextDate(due,plan.frequency);return {id:id(),recurringExpenseId:plan.id,installmentNumber:last.installmentNumber+index+1,amount:String(plan.amount),dueDate:dateValue(due),status:"pending" as const};});
          await tx.insert(recurringExpenseInstallments).values(more);
        }
      }
    }
  });
  return {success:true};
}

export async function archiveRecurringExpense(idValue:string) {
  await db.update(recurringExpenses).set({isActive:false}).where(eq(recurringExpenses.id,idValue));
  return {success:true};
}
