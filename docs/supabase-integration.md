# Preparação para backend (Lovable Cloud)

Hoje o estado completo (`GameState`, em `src/lib/game/types.ts`) é salvo no navegador por
`localRepository` e sincroniza entre abas. Para sincronizar entre aparelhos, implemente
`GameRepository` (`src/lib/game/repository.ts`) com banco + tempo real.

Tabelas sugeridas (uma por interface):

| Tabela | Origem | Observações |
| --- | --- | --- |
| guilds | `Guild` + `Dragon` | nome, baú, sequência saudável, âncora quinzenal, dragão |
| guild_members | `Player` | `user_id` (auth) ↔ `p1`/`p2`, nome, hp, xp, moedas |
| quests | `Quest` | categoria, frequência, dono, prazo, ciclo concluído, `tracker` |
| completions | `Completion` | histórico de quem fez, XP/moedas/HP |
| water_logs | `WaterDay.entries` | um registro por copo (ml) |
| rewards / redemptions | `Reward` / `Redemption` | loja e resgates |
| events / medals | `GameEvent` / `MedalUnlock` | diário de bordo e medalhas |

Todas as políticas de acesso devem limitar leitura/escrita aos membros da mesma guilda.
O motor (`src/lib/game/engine.ts`) é puro e pode rodar no servidor para validar ações.
