
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, familyMembers } from "@/lib/db/schema";

export async function listAccounts() {
  const rows = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      bankName: accounts.bankName,
      ownerMemberId: accounts.ownerMemberId,
      cardLast4: accounts.cardLast4,
      ibanLast4: accounts.ibanLast4,
      accountNumberLast4: accounts.accountNumberLast4,
      paymentPriority: accounts.paymentPriority,
      accountType: accounts.accountType,
      initialBalance: accounts.initialBalance,
    })
    .from(accounts)
    .where(eq(accounts.isActive, true))
    .orderBy(desc(accounts.createdAt));

  return rows.map((row) => ({
    ...row,
    initialBalance: String(row.initialBalance),
  }));
}
