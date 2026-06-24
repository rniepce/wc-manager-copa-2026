# Copa Manager 2026 ⚽

Mini **Football Manager da Copa do Mundo** como PWA mobile. Escolha uma das 48
seleções, monte os 11, defina a formação e o estilo de jogo, e acompanhe a partida
por uma **barra de território + estatísticas ao vivo**, com controle de velocidade
e substituições. O foco é o **motor de simulação**: a cada lance ele cruza os
atributos individuais dos jogadores com as táticas dos dois times para decidir
posse, finalizações, defesas, gols (e quem ganha).

## Como rodar

```bash
npm install
npm run dev        # servidor de desenvolvimento (http://localhost:5173)
npm run build      # build de produção (gera PWA: service worker + manifest em dist/)
npm run preview    # serve o build de produção
npm run check      # checagem de tipos (svelte-check)
```

## Dados das seleções

- **Reais:** nomes, posições, idades, clubes e técnicos das 48 seleções vêm da
  Wikipédia (*2026 FIFA World Cup squads*).
- **Gerados:** os atributos (velocidade, passe, chute, defesa, etc.) são
  **procedurais e determinísticos** — atributos estilo FIFA são proprietários e
  não têm fonte livre. Não são ratings oficiais.

Pipeline (regenera `src/lib/data/teams.json`):

```bash
# baixe a fonte uma vez:
curl "https://en.wikipedia.org/w/index.php?title=2026_FIFA_World_Cup_squads&action=raw" \
  -o scripts/.cache/squads-2026.wikitext
node scripts/build-squads.mjs
```

`scripts/build-squads.mjs` faz o parse dos elencos, calcula a força de cada time
**ancorada no ranking FIFA** e ajustada pela reputação dos clubes do elenco, dá
**destaque a craques conhecidos** (lista curada de nomes), e gera os atributos com
um PRNG semeado pelo nome do jogador (reprodutível). As tabelas (`FIFA`, `STARS`,
`CLUB_TIERS`) ficam no topo do script e podem ser refinadas à mão.

### Equilíbrio do motor

`scripts/balance.ts` roda milhares de partidas headless para aferir gols médios,
domínio do favorito e simetria mando/visitante:

```bash
npx esbuild scripts/balance.ts --bundle --platform=node --format=esm \
  --outfile=scripts/.cache/balance.mjs && node scripts/.cache/balance.mjs
```

Alvos atuais: ~2,5 gols/partida, ~8% de 0×0, e táticas com efeito real.

## Arquitetura

```
src/
  lib/
    types.ts            tipos centrais (Player, Team, Tactics, ...)
    teams.ts            carrega/indexa teams.json
    formations.ts       coordenadas das 6 formações
    lineup.ts           escalação automática + utilidades
    ui.ts               cores/labels da UI
    data/teams.json     dataset gerado (48 seleções) — saída de build-squads.mjs
    engine/
      ratings.ts        notas agregadas do time (a partir dos 11)
      tactics.ts        táticas -> modificadores numéricos
      cohesion.ts       entrosamento: encaixe das táticas com o ESTILO do elenco
      ai.ts             táticas/escalação e reação do adversário
      commentary.ts     narração (PT-BR)
      penalties.ts      disputa de pênaltis (cobrador × goleiro)
      match.ts          motor: posse, chances, conversão por atributos individuais,
                        cansaço/jogador, cartões, lesões, notas e estatísticas
  stores.ts             estado/navegação (Svelte stores + localStorage)
  components/            telas (seleção, elenco, escalação, táticas, partida, ...)
```

Fluxo: **seleção → escalação → táticas → adversário → partida → resultado**.

Stack: **Svelte 5 + TypeScript + Vite**, `vite-plugin-pwa` (offline/instalável).
UI em português, mobile-first.
