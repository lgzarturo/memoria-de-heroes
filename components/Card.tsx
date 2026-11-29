import type { CSSProperties, KeyboardEvent } from 'react';
import GameIcon from './GameIcon';

type CardState = 'hidden' | 'open' | 'mismatch' | 'matched';

interface CardProps {
  image: string;
  name: string;
  index: number;
  state: CardState;
  locked: boolean;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export default function Card({ image, name, index, state, locked, onClick, onKeyDown }: CardProps) {
  const hidden = state === 'hidden';
  const label = hidden ? 'oculta' : state === 'matched' ? `${name}, emparejada` : name;
  const shuffleStyle = {
    '--shuffle-index': index,
    '--shuffle-delay': `${(index % 9) * 13}ms`,
    '--shuffle-x': `${((index * 7) % 11 - 5) * 7}%`,
    '--shuffle-y': `${((index * 3) % 9 - 4) * 9}%`,
    '--shuffle-rotation': `${((index * 5) % 13 - 6) * 3}deg`,
  } as CSSProperties;

  return (
    <button
      type="button"
      className="memory-card"
      data-state={state}
      style={shuffleStyle}
      aria-label={`Carta ${index + 1}, ${label}`}
      aria-disabled={locked || !hidden}
      tabIndex={state === 'matched' ? -1 : 0}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span className="card-back" aria-hidden="true">
        <span className="card-orbit"><GameIcon name="mark" /></span>
      </span>
      {!hidden && (
        <span className="card-face" aria-hidden="true" style={{ backgroundImage: `url(${image})` }}>
          {state === 'matched' && <span className="card-check"><GameIcon name="check" /></span>}
        </span>
      )}
    </button>
  );
}
