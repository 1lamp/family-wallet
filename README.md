# Family Wallet — کیف پول خانواده

A Persian-first, RTL family finance design preview built with React 19, TypeScript, TanStack Start, Tailwind CSS v4, shadcn/Radix and Recharts.

## Current scope

- Shared-family dashboard with sample net worth, bank accounts, investments, monthly income/expenses, budgets and goals.
- Responsive desktop/mobile navigation, Persian numerals, Toman amounts and Jalali date display.
- Searchable sample transactions, account details, asset allocation and light/dark appearance settings.
- Contextual transaction preview with validation, editable review and explicit confirmation.

**All financial records are labeled demo data.** This version does not authenticate users, store transactions, change account balances, fetch live prices or connect AI/voice services. It is not a Laravel/MySQL application. See `roadmap.md` and the approved design proposal under `.lovable/plan/` for later stages.

## Development

Install [Bun](https://bun.sh), then run:

```sh
git clone https://github.com/1lamp/family-wallet.git
cd family-wallet
bun install
bun run dev
```

## Tests

```sh
bunx vitest run src/features/wallet/preview-rules.test.ts src/test/app-routing.test.tsx --maxWorkers=2
```

Financial preview rules are isolated from presentation in `src/features/wallet/preview-rules.ts`. Sample fixtures live in `src/features/wallet/demo-data.ts`, reusable financial views in `src/components/finance`, and localization helpers in `src/lib/persian.ts`.

## Repository delivery

This repository receives a one-time source export through GitHub's API. It is not automatically connected to Lovable Git sync, and uploading the source does not publish the app.
