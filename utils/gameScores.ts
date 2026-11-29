export interface Score {
  playerName: string;
  score: number;
}

const scoresKey = 'memory-game-scores';

export function readScores(): Score[] {
  try {
    const saved = JSON.parse(localStorage.getItem(scoresKey) ?? '[]');
    if (!Array.isArray(saved)) return [];

    return saved
      .filter((entry): entry is Score =>
        typeof entry?.playerName === 'string' && Number.isInteger(entry.score) && entry.score > 0)
      .sort((first, second) => first.score - second.score);
  } catch {
    return [];
  }
}

export function saveScores(scores: Score[]) {
  try {
    localStorage.setItem(scoresKey, JSON.stringify(scores));
  } catch {
    // Keep records available in the current session when storage is unavailable.
  }
}
