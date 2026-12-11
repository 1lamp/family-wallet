# Family Wallet — design proposal

## Scope and environment
Build a private, Persian-first family finance workspace, not a generic expense tracker. This proposal is the approval stage; no financial interface or backend is implemented yet.

**Repository finding:** the actual project is a fresh React 19 + TypeScript + TanStack Start application with Tailwind v4, shadcn/Radix controls, Lucide icons and Recharts. There is no Laravel application or MySQL connection here. Preserve this supported framework; do not pretend this is a Laravel integration. A future Laravel connection would require access to that separate application and its API. If a working backend is requested here instead, use Lovable Cloud after approval.

## 1. Product architecture and navigation
One shared family financial space. Member identity is attribution, never an ownership filter or a personal balance.

Desktop: persistent, collapsible right sidebar, compact top bar, and fluid content area. Sidebar groups:
- **Overview:** داشبورد (Dashboard).
- **Daily finances:** تراکنش‌ها (Transactions), حساب‌های بانکی (Bank accounts).
- **Wealth:** دارایی‌ها و سرمایه‌گذاری‌ها (Assets & investments), بدهی‌ها و مطالبات (Debts & receivables).
- **Planning:** بودجه‌ها (Budgets), اهداف مالی (Goals), تراکنش‌های دوره‌ای (Recurring).
- **Analysis & administration:** گزارش‌ها (Reports), تنظیمات (Settings).

Top bar: page title, Jalali reporting period, search, reminders, member identity, and contextual add action. No wallet switcher.

Mobile: bottom navigation for Dashboard, Transactions, Assets and More; full-height menu for remaining sections. A consistent add action opens the contextual transaction sheet. Desktop tables become mobile record lists, not compressed tables.

## 2. Design system
**Direction:** a quiet financial ledger with strong hierarchy, fine separators, restrained emerald accents and legible Persian typography. Balances take precedence over decoration.

Proposed semantic palette, converted to OKLCH tokens during implementation:
- Light canvas: cool near-white `#F7F9FA`; surfaces `#FFFFFF`; ink `#172B2A`.
- Primary: deep emerald `#087F68`; secondary: restrained blue `#416C9B`.
- Income/profit: `#168461`; expense/loss: `#C54949`; warning: `#B67A17`.
- Muted text: `#667572`; borders: `#DFE6E4`.
- Dark canvas: `#121B1A`; surfaces: `#1B2826`; ink: `#E7EFEC`; primary: `#55C3A3`.

Color never stands alone: use text, signs and icons for financial meaning. No gradients or decorative background artwork. Use charts, asset-type symbols and recognizable bank identifiers as purposeful visuals.

Typography: Vazirmatn with Persian-capable system fallback; 14–16px body, 12–13px supporting labels, 22–24px page titles and 28–32px primary balance. Tabular monetary figures; zero letter spacing. Values remain readable without viewport-scaled font sizes.

Spacing: 4/8/12/16/24/32/48px scale. Surfaces and repeated records use 6–8px corners. Sections are unframed layouts rather than floating cards. Minimal shadows reserved for overlays.

Reusable controls: primary/secondary/destructive buttons, icon actions with tooltips, amount and Jalali date inputs, searchable selectors, segmented transaction types, filter drawers, tables, mobile records, progress indicators, chart legends, contextual sheets and confirmation summaries. Explicit focus, disabled, pending and error states. Theme choice in Settings; both appearances tested.

Responsive: large desktops show multi-column financial summaries, laptops reduce columns, tablets use two-column summaries, phones use single-column sections and bottom sheets. Maintain meaningful reading order in RTL; isolate account identifiers and symbols where LTR is required.

## 3. Dashboard layout and high-fidelity direction
Prioritize four questions: What do we own? What can we spend? How is this month going? What needs attention?

```text
Desktop — content left, sidebar right
┌────────────────────────────────────────────────────────────┐
│ Period / Search / Add transaction             Page title    │
├────────────────────────────────────────────────────────────┤
│ Net worth (dominant)       Assets / Liabilities / Change     │
├────────────────────────────────────────────────────────────┤
│ Cash & banks        Investments       Income / Expense      │
├────────────────────────────────────────────────────────────┤
│ Net-worth trend (wide)               Asset allocation       │
├────────────────────────────────────────────────────────────┤
│ Recent transactions (wide)           Accounts / Upcoming    │
├────────────────────────────────────────────────────────────┤
│ Budgets / Goals          Savings / Investment performance   │
└────────────────────────────────────────────────────────────┘
```

A slim heading is followed by an unframed net-worth summary and three restrained comparison blocks. A broad, clearly labeled trend chart anchors the page; allocation uses a compact donut and a numeric legend. Recent activity and account balances remain visible without excessive scrolling. Budget warnings and upcoming installments use a small attention area, not multiple banners. Show monthly savings, realized/unrealized returns and additional trends in the lower analysis section.

Mobile order: net worth → cash and monthly flow → attention items → trend → recent transactions → accounts → planning. Charts retain readable axes and accessible numeric summaries.

**High-fidelity deliverable:** after this proposal is approved, implement the dashboard and transaction sheet first using the exact design tokens above, in clearly labeled demo mode. That running desktop/mobile preview becomes the visual review checkpoint before extending all screens.

## 4. Screen specifications
All screens share loading placeholders, meaningful empty states, visible retryable errors, active filters and a no-results reset. Demo values, stale valuations and unconfirmed records are visibly identified.

| Screen | Purpose and primary information | Primary / secondary actions and interactions | Important states / mobile treatment |
|---|---|---|---|
| Dashboard | Family net worth, assets, liabilities, liquid balances, monthly flow, savings, returns, trends, accounts and recent activity | Add transaction / inspect chart period, open account, review due items and records | No history, overdue debt, stale prices / prioritized stacked sections |
| Transactions | Description, amount, category, account, Jalali date, type and recording member | Add / search; filter by dates, category, account, type, amount and member; sort; paginate; open detail and audit history | Pending, confirmed, reversed and no results / record list and filter sheet |
| Bank accounts | Bank, holder metadata, type, optional identifier, opening and calculated balances, status and last activity | Add account / edit metadata, inspect ledger, transfer and reconcile | Active, archived and reconciliation difference / compact records with detail page |
| Assets & investments | Gold purity/quantity, fund price types, stock symbol, average cost, market value and realized/unrealized returns | Buy or sell / view detail, prices, history, fees, distributions and performance | Missing or stale price, partial holdings and price anomaly / list-to-detail navigation |
| Debts & receivables | Separate owed/owing balances, counterparty, installment schedule, due dates and payment history | Record debt/receivable or payment / inspect remaining balance and reminders | Due, overdue, partial and settled / labeled records with due-date emphasis |
| Budgets | Monthly category limits, actual vs planned, remaining balance and warnings | Set budget / edit plan and inspect contributing expenses | Healthy, approaching limit, exceeded and unbudgeted / labeled progress rows |
| Goals | Target, saved amount, target date, progress and contribution history | Create goal or contribute / inspect and edit target | On track, behind and complete / full-width progress records |
| Recurring | Rent, subscriptions, insurance, income and installment schedules; next occurrence and account | Add schedule / review occurrence, pause and edit future schedule | Upcoming, missed and paused / date-grouped list; no silent financial posting |
| Reports | Monthly/yearly/custom summaries, category expense, balances, allocation, returns, net worth, debts and savings | Choose report and period / inspect chart/table, compare and export Excel | No period data, stale valuations and export failure / one chart at a time with data list |
| Settings | Family members, preferences, categories, account defaults, audit access and price sources | Update configuration / manage source priority, manual prices and freshness rules | Permission denied, save pending and conflicting changes / grouped settings pages |

Investment detail includes purchase/sale history, price history, weighted-average cost, quantities, taxes/fees and distributions. Price monitoring distinguishes source, priority, value type, last update, unusual changes and manual overrides with attribution. Never imply a live market connection before one exists.

## 5. Transaction forms and interaction flows
**Common fields:** type, description, amount in Toman, account, Jalali date, category where applicable and optional note. Actor comes from the signed-in user in the production stage.

- Income/expense: amount, account and suitable category.
- Transfer: source, destination and amount; destination must differ. Display both balance effects, excluding income/expense totals.
- Asset purchase/sale: asset, units or weight, unit price, fees/taxes and settlement account; show cash and holding effects. Purchase is not consumption. Partial sale cannot exceed holdings.
- Debt receipt/payment: linked obligation, installment if applicable, amount and settlement account.
- Investment income/dividend: related holding, receiving account, amount and applicable deductions.
- Fee/tax: applicable transaction or asset context, account and amount.
- Adjustment/reversal: affected record/account, explanation and explicit review; preserve the original audit trail.

Flow: choose type → enter contextual fields → validate → show clear financial summary → confirm → receipt/detail. Preserve input on errors and prevent duplicate submission. Confirmed records offer correction/reversal rather than casual deletion.

**Persian natural-language entry:** text and optional voice → extraction → editable preview → identify missing/ambiguous fields → explicit confirmation. Never save automatically. Voice needs permission and a graceful unavailable fallback; no promise of AI extraction until the service is connected.

## 6. Technical implementation details
- Keep TanStack file-based routes and the existing bootstrap. Dashboard at `/`; distinct sections get distinct routes and route-specific Persian metadata.
- Feature folders group presentation, typed records and domain helpers. Shared UI primitives remain in `src/components/ui`; reusable financial views in `src/components/finance`; feature modules in `src/features`; localization helpers in `src/lib`.
- Semantic color, typography, spacing, chart and state tokens live in `src/styles.css`; reusable component variants consume them. No financial logic in view components.
- Locale helpers format Toman, Persian numerals and Jalali dates consistently. Internal dates are standard dates. Use proven date/parsing libraries when needed.
- Separate labeled visual-preview fixtures from live data. No fake production balances, local-storage financial system or page-load seeding.
- Production financial rules belong to authenticated server operations and an audited ledger. Implementation requires backend approval, appropriate access controls and tests for ownership, transfers, asset valuation, partial sales and confirmation workflows.
- Test concrete financial invariants separately from rendering. Verify the central confirmed transaction flow with a real session and stored read-back before calling production functionality complete.

## 7. Prioritized implementation roadmap and review gates
1. **Approve this proposal:** architecture, direction, screen coverage and adapted environment.
2. **Visual foundation:** Persian RTL design system, desktop/mobile navigation, dashboard and editable transaction preview using labeled demo fixtures. Review the high-fidelity preview before expanding.
3. **Core screen previews:** Transactions, Accounts and Investments with functional presentation interactions; then Debts, Budgets, Goals, Recurring, Reports and Settings. No misleading save or live-price behavior.
4. **Production foundation, separately approved:** family sign-in, shared ledger, account history, attribution, audited corrections and tested financial rules; replace demo reads with stored data.
5. **Advanced operations:** investment costing/partial sales, price sources, debt schedules, reports/Excel, and natural-language/voice integration with explicit confirmation.
6. **Acceptance:** desktop and phone verification, light/dark contrast, Persian/Jalali formatting, accessible controls, financial rule tests and authenticated end-to-end checks.

Approval authorizes stage 2, not an immediate unstructured build of every feature. Actual market sources, credentials and a separate Laravel API remain dependencies for their respective later stages.
