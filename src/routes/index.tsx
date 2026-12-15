import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { getWalletSnapshotFn } from "@/features/wallet/ledger/ledger.functions";

export const Route = createFileRoute("/")({
  loader: async () => ({ snapshot: await getWalletSnapshotFn() }),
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
  const { snapshot } = Route.useLoaderData();
  return <WalletDashboard snapshot={snapshot} />;
}
