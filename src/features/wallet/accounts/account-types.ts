export type WalletAccount = {
  id: string;
  name: string;
  bankName: string | null;
  ownerMemberId: string | null;
  ownerName: string | null;
  cardLast4: string | null;
  ibanLast4: string | null;
  accountNumberLast4: string | null;
  paymentPriority: number;
  accountType: "bank" | "cash" | "wallet" | "other";
  initialBalance: string;
  balance?: number;
};
