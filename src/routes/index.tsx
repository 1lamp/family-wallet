import { createFileRoute } from "@tanstack/react-router";
import { WalletDashboard } from "@/features/wallet/dashboard";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "داشبورد خانواده | Family Wallet" },
      { name: "description", content: "نمای یکپارچه دارایی‌ها، حساب‌ها، درآمد و هزینه خانواده؛ پیش‌نمایش طراحی کیف پول خانواده." },
      { property: "og:title", content: "داشبورد خانواده | Family Wallet" },
      { property: "og:description", content: "نمای روشن وضعیت مالی خانواده، دارایی‌ها و تراکنش‌های اخیر." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletDashboard,
});
