import type { Score } from '@/utils/gameScores';

export default function ScoresTable({ scores }: { scores: Score[] }) {
  if (!scores.length) {
    return <p className="dialog-copy">Completa una partida para registrar tu primer récord.</p>;
  }

  return (
    <ol className="score-list">
      {scores.map(({ playerName, score }, index) => (
        <li key={index}>
          <span className="score-rank">{index + 1}</span>
          <span>{playerName}</span>
          <strong>{score} intentos</strong>
        </li>
      ))}
    </ol>
  );
}
