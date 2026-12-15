import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/auth.server";
import { createCategory, deactivateCategory, listCategories, updateCategory } from "./categories.server";
const id=z.string().uuid();
export const listCategoriesFn=createServerFn({method:"GET"}).handler(async()=>{await requireUser();return listCategories();});
export const createCategoryFn=createServerFn({method:"POST"}).inputValidator(z.object({name:z.string().trim().min(2).max(100),type:z.enum(["income","expense"])})).handler(async({data})=>{await requireAdmin();return createCategory(data);});
export const updateCategoryFn=createServerFn({method:"POST"}).inputValidator(z.object({id,name:z.string().trim().min(2).max(100)})).handler(async({data})=>{await requireAdmin();return updateCategory(data);});
export const deactivateCategoryFn=createServerFn({method:"POST"}).inputValidator(z.object({id})).handler(async({data})=>{await requireAdmin();return deactivateCategory(data.id);});
