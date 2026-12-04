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

- Wizard validation stays in `stepProblem`; every blocked Continue centers and focuses feedback. On Down days it instead centers and focuses the first incomplete habit, reports browser validation, and shows field-level feedback. Clear custom validity when that field changes so corrected answers can advance.

- Private per-user JSON is stored in `public.user_data`, keyed by a plain UUID, with authenticated owner-only policies for all CRUD operations; Cloud manages account identities separately.
- Database schema regression tests verify migration constraints and owner policy clauses; verify deployed policy metadata with Cloud tools rather than unavailable direct database credentials.
- Form placeholders must read as examples (italic, faded via `fieldClass`, "e.g." on down-day answers) — dark example text was mistaken for real answers and made Continue look broken.
- Wizard `go()` watches each navigation: if the step hasn't changed ~700ms later it shows the first `stepProblem`, or, when answers are complete, does a full page load to the target step via `hardNavigate` (in-app navigation stalled inside the editor preview), and logs `[wizard] stuck` — so a Continue click can never look like nothing happened. Redirect (bounce) messages render only while they still match the current step's problem.
- Button-driven `navigate()` calls go through `navigateOrLoad` (src/lib/hard-navigate.ts), which falls back to a full page load if the address hasn't changed ~700ms later; app state is in localStorage, so a reload loses nothing.
