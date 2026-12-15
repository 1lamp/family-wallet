import { createFileRoute, redirect } from "@tanstack/react-router";
import { authStatusFn } from "@/features/auth/auth.functions";
import { listCategoriesFn } from "@/features/wallet/categories.functions";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { getWalletSnapshotFn } from "@/features/wallet/ledger/ledger.functions";
import { getAssetsDebtsSnapshotFn } from "@/features/wallet/assets-debts.functions";
import { getPlanningSnapshotFn } from "@/features/wallet/planning.functions";
import { getFinancialReportsFn } from "@/features/wallet/reports.functions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const auth = await authStatusFn();
    if (auth.needsSetup) throw redirect({ to: "/setup" });
    if (!auth.user) throw redirect({ to: "/login" });
    const now = new Date();
    const [snapshot, portfolio, planning, reports, categories] = await Promise.all([getWalletSnapshotFn(), getAssetsDebtsSnapshotFn(), getPlanningSnapshotFn(), getFinancialReportsFn({data:{mode:"month",year:now.getFullYear(),month:now.getMonth()+1}}), listCategoriesFn()]);
    return { snapshot, portfolio, planning, reports, categories, user: auth.user };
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
  const { snapshot, portfolio, planning, reports, categories, user } = Route.useLoaderData();
  return <WalletDashboard snapshot={snapshot} portfolio={portfolio} planning={planning} reports={reports} categories={categories} user={user} />;
}
