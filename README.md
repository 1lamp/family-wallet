# Family Wallet — کیف پول خانواده

اپلیکیشن مدیریت مالی خانواده با رابط فارسی و RTL، React 19، TypeScript، TanStack Start، Tailwind CSS v4، shadcn/Radix، Recharts، Drizzle ORM و MySQL.

## قابلیت‌ها
- حساب‌های بانکی و دفتر تراکنش خانواده
- دارایی‌ها، طلا، صندوق، سهام، ارز و محاسبه بهای تمام‌شده
- بدهی‌ها، مطالبات و اقساط
- بودجه، اهداف پس‌انداز و هزینه‌های دوره‌ای
- گزارش‌های مالی و جستجوی تراکنش‌ها
- تعریف چند منبع قیمت JSON برای هر دارایی و ثبت تاریخچه قیمت

## راه‌اندازی محلی
Node.js 22+ و MySQL لازم است. متغیرهای اتصال دیتابیس را در .env تنظیم کنید:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=family_wallet
DB_PASSWORD=change-this
DB_NAME=family_wallet
DB_URL=mysql://family_wallet:change-this@127.0.0.1:3306/family_wallet
PRICE_SOURCE_ALLOWED_HOSTS=
```

سپس:

```sh
npm install
npx drizzle-kit migrate
npm run dev
```

## آزمون‌ها و ساخت
```sh
npm test
npm run lint
npm run build
```

## امنیت
راهنمای کامل در SECURITY_AND_OPERATIONS.md است. برنامه هنوز احراز هویت ندارد؛ آن را روی اینترنت عمومی یا هاست اشتراکی منتشر نکنید.
