import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { getWalletSnapshotFn } from "@/features/wallet/ledger/ledger.functions";
import { getAssetsDebtsSnapshotFn } from "@/features/wallet/assets-debts.functions";
import { getPlanningSnapshotFn } from "@/features/wallet/planning.functions";
import { getFinancialReportsFn } from "@/features/wallet/reports.functions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const now = new Date();
    const [snapshot, portfolio, planning, reports] = await Promise.all([getWalletSnapshotFn(), getAssetsDebtsSnapshotFn(), getPlanningSnapshotFn(), getFinancialReportsFn({data:{mode:"month",year:now.getFullYear(),month:now.getMonth()+1}})]);
    return { snapshot, portfolio, planning, reports };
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
  const { snapshot, portfolio, planning, reports } = Route.useLoaderData();
  return <WalletDashboard snapshot={snapshot} portfolio={portfolio} planning={planning} reports={reports} />;
}
