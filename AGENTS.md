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

- Keep checkout map loading browser-only with the native Google Maps callback; customer location selection must not require login or server geocoding.
- Build manually sent WhatsApp orders in the shared order utility, including the optional customer-selected map point; delivery fees remain separate from product totals.
- Keep storefront lightning artwork in a non-interactive, clipped background layer with token-based colors so decoration cannot block shopping controls or create horizontal scrolling.
- Resolve billable delivery routes only through an authenticated server function with one fixed origin, one destination, debounce and bounded short-lived caching; this prevents a public Maps proxy while preserving guest map selection and WhatsApp orders.
- Bind expiring HMAC-signed route quotes to the exact address and optional map point; checkout verifies the signature and recalculates fees server-side rather than trusting client distances or amounts.
- Store validated route distance on orders; regional delivery settings remain available for legacy administration but must not override distance-based delivery pricing.
