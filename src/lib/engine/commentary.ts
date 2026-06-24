// Geração de narração textual (PT-BR) para os eventos da partida.

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const commentary = {
  kickoff: (home: string, away: string) =>
    pick([
      `Bola rolando! ${home} x ${away}.`,
      `Começa a partida entre ${home} e ${away}!`,
      `Apita o árbitro — ${home} e ${away} em campo!`,
    ]),
  goal: (scorer: string, team: string) =>
    pick([
      `⚽ GOL! ${scorer} marca para ${team}!`,
      `⚽ É GOOOL de ${scorer}! ${team} balança a rede!`,
      `⚽ ${scorer} não perdoa e amplia para ${team}!`,
      `⚽ Que finalização de ${scorer}! Gol de ${team}!`,
    ]),
  shotSaved: (shooter: string, keeper: string) =>
    pick([
      `🧤 ${keeper} faz grande defesa no chute de ${shooter}!`,
      `🧤 Defendeu! ${keeper} pega o chute de ${shooter}.`,
      `Chutou ${shooter}, mas ${keeper} estava lá!`,
    ]),
  miss: (shooter: string) =>
    pick([
      `Pra fora! ${shooter} mandou por cima.`,
      `${shooter} finaliza, mas a bola passa raspando a trave!`,
      `Que chance! ${shooter} desperdiça.`,
    ]),
  corner: (team: string) => pick([`Escanteio para ${team}.`, `${team} ganha um córner.`]),
  foul: (player: string) => pick([`Falta de ${player}.`, `${player} comete a falta.`]),
  yellow: (player: string) => `🟨 Cartão amarelo para ${player}.`,
  red: (player: string, second: boolean) =>
    second ? `🟥 ${player} leva o segundo amarelo e está expulso!` : `🟥 Cartão vermelho direto para ${player}!`,
  injury: (out: string, inn: string, team: string) => `🚑 ${out} se machuca; ${team} coloca ${inn}.`,
  injuryDown: (player: string, team: string) => `🚑 ${player} sai lesionado e ${team} fica com um a menos!`,
  chance: (team: string) => pick([`${team} chega com perigo!`, `Boa trama de ${team} no ataque.`]),
  half: () => `Fim do primeiro tempo.`,
  secondHalf: () => `Começa o segundo tempo!`,
  sub: (out: string, inn: string, team: string) => `🔁 ${team}: sai ${out}, entra ${inn}.`,
  fulltime: (home: string, hg: number, ag: number, away: string) =>
    `Fim de jogo! ${home} ${hg} x ${ag} ${away}.`,
};
