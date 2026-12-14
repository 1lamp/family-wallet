# Family Wallet roadmap

## Approved stage 2 — visual review checkpoint
- [x] Establish the Persian RTL design system and desktop/mobile navigation.
- [x] Build the dashboard with explicitly labeled sample financial data.
- [x] Build the editable transaction preview with explicit confirmation and contextual fields.
- [x] Verify financial preview rules, dashboard interactions, and desktop/mobile layouts; 7 tests passed and browser flows verified.

## Later stages — require visual review or separate approval
- Full section interfaces follow approval of the dashboard preview.
- Production sign-in, stored financial ledger, live prices, and AI/voice services require separate approval and service setup.

## New request — GitHub delivery
- [x] Transfer the complete current application source to `1lamp/family-wallet` on `main`; all 84 exported source files verified byte-for-byte. One-time export, not automatic Git sync or app publishing.


## Approved stage 3 — real accounts and cash ledger
- [x] Replace the dashboard route's sample accounts with MySQL-backed account data.
- [x] Add account creation, metadata editing, and safe archival while preserving historical ledger references.
- [x] Persist income, expense, and transfer transactions with transaction date, category, and family member attribution.
- [x] Calculate account balances and current-month cash flow from stored ledger entries; empty database shows zero/empty states.
- [ ] Verify database migration state, build, and end-to-end flows locally before merge.

## Stage 3 scope notes
- Existing Drizzle schema and migration are reused; no schema migration was added.
- Investment assets, debts, budgets, recurring payments, authentication, and price feeds remain later stages.
