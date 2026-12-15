import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
const normalize = (value:string) => value.normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ").trim().toLocaleLowerCase("fa");
export async function listCategories() { return db.select({id:categories.id,name:categories.name,type:categories.type,isActive:categories.isActive}).from(categories).orderBy(categories.type,categories.name); }
export async function createCategory(input:{name:string;type:"income"|"expense"}) {
 const name=input.name.normalize("NFKC").replace(/\s+/g," ").trim(); const normalizedName=normalize(name);
 if(name.length<2) throw new Error("نام دسته‌بندی حداقل دو حرف باشد.");
 const [existing]=await db.select({id:categories.id}).from(categories).where(and(eq(categories.type,input.type),eq(categories.normalizedName,normalizedName))).limit(1);
 if(existing) throw new Error("این دسته‌بندی از قبل وجود دارد.");
 const id=crypto.randomUUID(); await db.insert(categories).values({id,name,normalizedName,type:input.type,isActive:true}); return {id};
}
export async function updateCategory(input:{id:string;name:string}) {
 const name=input.name.normalize("NFKC").replace(/\s+/g," ").trim(); const normalizedName=normalize(name);
 if(name.length<2) throw new Error("نام دسته‌بندی حداقل دو حرف باشد.");
 const [current]=await db.select().from(categories).where(eq(categories.id,input.id)).limit(1); if(!current) throw new Error("دسته‌بندی پیدا نشد.");
 const [duplicate]=await db.select({id:categories.id}).from(categories).where(and(eq(categories.type,current.type),eq(categories.normalizedName,normalizedName))).limit(1);
 if(duplicate&&duplicate.id!==input.id) throw new Error("دسته‌بندی مشابهی وجود دارد.");
 await db.update(categories).set({name,normalizedName}).where(eq(categories.id,input.id)); return {success:true};
}
export async function deactivateCategory(id:string) {
 const [row]=await db.select({id:categories.id}).from(categories).where(eq(categories.id,id)).limit(1); if(!row) throw new Error("دسته‌بندی پیدا نشد.");
 await db.update(categories).set({isActive:false}).where(eq(categories.id,id)); return {success:true};
}
