import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/features/auth/auth.server";
import { archiveRecurringExpense, contributeToGoal, createRecurringExpense, createSavingsGoal, getPlanningSnapshot, payRecurringExpense, saveBudget, saveRecurringInstallments, updateRecurringInstallment } from "./planning.server";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const getPlanningSnapshotFn = createServerFn({method:"GET"}).handler(async()=>{await requireUser();return getPlanningSnapshot();});
export const saveBudgetFn = createServerFn({method:"POST"}).inputValidator(z.object({categoryId:z.string().uuid(),month:z.string().regex(/^\d{4}-\d{2}$/),amount:z.string().regex(/^\d{1,15}$/)})).handler(async({data})=>{await requireUser();return saveBudget(data);});
export const createSavingsGoalFn = createServerFn({method:"POST"}).inputValidator(z.object({title:z.string().trim().min(2).max(150),targetAmount:z.string().regex(/^\d{1,15}$/),currentAmount:z.string().regex(/^\d{1,15}$/).default("0"),targetDate:z.string().default("")})).handler(async({data})=>{await requireUser();return createSavingsGoal(data);});
export const contributeToGoalFn = createServerFn({method:"POST"}).inputValidator(z.object({goalId:z.string().uuid(),amount:z.string().regex(/^\d{1,15}$/)})).handler(async({data})=>{await requireUser();return contributeToGoal(data);});
export const createRecurringExpenseFn = createServerFn({method:"POST"}).inputValidator(z.object({title:z.string().trim().min(2).max(150),personName:z.string().max(150).default(""),amount:z.string().regex(/^\d{1,15}$/),installmentCount:z.number().int().min(1).max(600).nullable(),accountId:z.string().uuid(),categoryId:z.string().uuid().nullable().default(null),frequency:z.enum(["monthly","weekly","yearly"]),nextDueDate:date})).handler(async({data})=>{await requireUser();return createRecurringExpense(data);});
export const payRecurringExpenseFn = createServerFn({method:"POST"}).inputValidator(z.object({installmentId:z.string().uuid()})).handler(async({data})=>{const user=await requireUser();return payRecurringExpense({installmentId:data.installmentId,performedById:user.id});});
export const archiveRecurringExpenseFn = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid()})).handler(async({data})=>{await requireUser();return archiveRecurringExpense(data.id);});

export const saveRecurringInstallmentsFn = createServerFn({method:"POST"}).inputValidator(z.object({installments:z.array(z.object({id:z.string().uuid(),amount:z.string().regex(/^\\d{1,15}$/)})).min(1).max(600)})).handler(async({data})=>{await requireUser();return saveRecurringInstallments(data);});
export const updateRecurringInstallmentFn = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid(),amount:z.string().regex(/^\d{1,15}$/),scope:z.enum(["one","future"])})).handler(async({data})=>{await requireUser();return updateRecurringInstallment(data);});
