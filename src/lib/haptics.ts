// Vibração tátil (best-effort: funciona em Android/Chrome; iOS ignora).
function buzz(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}

export const haptics = {
  tap: () => buzz(8),
  select: () => buzz(16),
  goal: () => buzz([0, 60, 45, 110]),
  whistle: () => buzz([0, 35, 25, 35]),
  sub: () => buzz([0, 22, 16, 22]),
};
