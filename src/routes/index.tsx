import { createFileRoute } from "@tanstack/react-router";
import { WorkingDashboard } from "@/features/wallet/working-dashboard";
import { getWalletSnapshotFn } from "@/features/wallet/ledger/ledger.functions";

export const Route = createFileRoute("/")({
  loader: async () => ({ snapshot: await getWalletSnapshotFn() }),
  head: () => ({
    meta: [
      { title: "کیف پول خانواده | Family Wallet" },
      { name: "description", content: "مدیریت واقعی حساب‌ها و تراکنش‌های مالی خانواده" },
      { property: "og:title", content: "کیف پول خانواده | Family Wallet" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { snapshot } = Route.useLoaderData();
  return <WorkingDashboard snapshot={snapshot} />;
}
