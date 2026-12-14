<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Family Wallet structure
- The approved implementation now includes a persisted family ledger for accounts and income/expense/transfers. Keep authoritative financial calculations server-side and never mix demo fixtures into real balances or reports.
- Group wallet fixtures and preview rules in `src/features/wallet`, reusable financial presentation in `src/components/finance`, and locale formatting in `src/lib`; separation prevents financial logic from becoming view-specific.
- Keep financial classification outside UI components and authoritative ledger calculations server-side; transfers and investment operations must not be mistaken for consumption flow.
- Keep navigation to review-stage summaries in accessible dialogs until full section pages are approved; do not add links to missing routes.
- Define appearance and responsive roles in the global semantic-token design system; this keeps Persian RTL and both appearance modes consistent.
