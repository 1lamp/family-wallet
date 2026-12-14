
export type WalletAccount = {
  id: string;
  name: string;
  bankName: string | null;
  accountType: "bank" | "cash" | "wallet" | "other";
  initialBalance: string;
};
