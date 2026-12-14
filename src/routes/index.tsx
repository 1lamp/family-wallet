
import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { getAccounts } from "@/features/wallet/accounts/accounts.functions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const accounts = await getAccounts();
    return { accounts };
  },
  head: () => ({
    meta: [
      { title: "داشبورد خانواده | Family Wallet" },
      {
        name: "description",
        content:
          "نمای یکپارچه دارایی‌ها، حساب‌ها، درآمد و هزینه خانواده.",
      },
      { property: "og:title", content: "داشبورد خانواده | Family Wallet" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { accounts } = Route.useLoaderData();
  return <WalletDashboard accounts={accounts} />;
}
