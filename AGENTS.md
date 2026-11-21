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

## Project rules

- Game logic lives in pure functions in `src/lib/game/engine.ts` + `rules.ts` (state in, state out); UI only dispatches them via `useGame().dispatch`. Why: same rules can move server-side and stay unit-tested.
- Persistence goes through the `GameRepository` interface (`src/lib/game/repository.ts`); bump `SCHEMA_VERSION` and extend `migrateState` in `seed.ts` when the state shape changes. Why: users keep progress across updates and a backend repo can swap in.
- Reward/penalty numbers are constants in `rules.ts`, covered by `src/test/game-rules.test.ts`. Why: one source of truth for the scoring the couple agreed on.

## Project rules

- Cloud sync goes through `supabaseRepository` (`src/lib/game/repository.ts`): whole state in one `guild_saves` row via the `guild_load`/`guild_save` RPCs with the `x-guild-key` header, optimistic `revision` (on conflict adopt the newer remote), and a Realtime broadcast "saved" ping that makes other devices refetch. Why: header-based RLS hides rows from postgres_changes, so broadcast + refetch is the only reliable live channel.
- `activePlayer` is per device/tab and is never taken from the synced state. Why: each partner keeps their own player selected on their own phone.
- `processCycles` only closes cycles forward (`cur > prev`). Why: synced devices with a lagging clock/timezone must never re-apply penalties.
- Startup always reads the cloud `guild_saves` row first; `createSeedState` runs only when the cloud confirms no guild exists. If the cloud is unreachable and the device has no cached copy, `load()` throws `CloudUnavailableError` and the app shows a retry screen. Why: a new phone must never open (and save) a blank Egg guild.
