import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { getWalletSnapshotFn } from "@/features/wallet/ledger/ledger.functions";
import { getAssetsDebtsSnapshotFn } from "@/features/wallet/assets-debts.functions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [snapshot, portfolio] = await Promise.all([getWalletSnapshotFn(), getAssetsDebtsSnapshotFn()]);
    return { snapshot, portfolio };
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
  const { snapshot, portfolio } = Route.useLoaderData();
  return <WalletDashboard snapshot={snapshot} portfolio={portfolio} />;
}
