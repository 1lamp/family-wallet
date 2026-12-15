import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { getWalletSnapshotFn } from "@/features/wallet/ledger/ledger.functions";
import { getAssetsDebtsSnapshotFn } from "@/features/wallet/assets-debts.functions";
import { getPlanningSnapshotFn } from "@/features/wallet/planning.functions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [snapshot, portfolio, planning] = await Promise.all([getWalletSnapshotFn(), getAssetsDebtsSnapshotFn(), getPlanningSnapshotFn()]);
    return { snapshot, portfolio, planning };
  },
  head: () => ({
    meta: [
      { title: "داشبورد خانواده | Family Wallet" },
      { name: "description", content: "نمای یکپارچه و واقعی حساب‌ها و تراکنش‌های خانواده" },
      { property: "og:title", content: "داشبورد خانواده | Family Wallet" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { snapshot, portfolio, planning } = Route.useLoaderData();
  return <WalletDashboard snapshot={snapshot} portfolio={portfolio} planning={planning} />;
}
