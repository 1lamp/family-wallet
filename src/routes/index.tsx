
import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";
import { previewWalletAccounts } from "@/features/wallet/demo-data";

export const Route = createFileRoute("/")({
  loader: () => ({ accounts: previewWalletAccounts }),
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
