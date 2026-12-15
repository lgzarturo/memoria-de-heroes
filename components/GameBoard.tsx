'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { shuffleArray } from '@/utils/shuffle';
import { readScores, saveScores, type Score } from '@/utils/gameScores';
import { useGameAudio } from '@/utils/useGameAudio';
import Card from './Card';
import GameIcon from './GameIcon';
import ScoresTable from './ScoreTables';

const heroes = [
  'Naruto', 'Luffy', 'Venom', 'Tripulante turquesa con sombrero', 'Hello Kitty', 'Kakashi',
  'Batman', 'Zoro', 'Tripulante rojo en silencio', 'Tripulante blanco con aureola', 'Doflamingo', 'Rock Lee',
  'Spider-Man', 'Iron Man', 'Superman', 'Flash', 'Unicornio levantando pesas', 'Jake el perro',
  'Doctor Doom', 'Satoru Gojo', 'Linterna Verde',
].map((name, index) => ({
  name,
  image: `/images/memory-game-${String(index + 1).padStart(2, '0')}.jpg`,
}));
const pairCount = heroes.length;
const shuffleDuration = 620;

interface Round {
  id: number;
  deck: typeof heroes;
  open: number[];
  matched: number[];
  attempts: number;
  streak: number;
  startedAt: number | null;
  finishedAt: number | null;
  isRecord: boolean;
  shuffling: boolean;
}

function newRound(id: number, deck: typeof heroes, shuffling = false): Round {
  return {
    id, deck, open: [], matched: [], attempts: 0, streak: 0,
    startedAt: null, finishedAt: null, isRecord: false, shuffling,
  };
}

function formatTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function trackGame(event: "memory_game_start" | "memory_game_complete", metrics = {}) {
  if (process.env.NODE_ENV !== "production" || !process.env.NEXT_PUBLIC_GTM_ID) return;
  const analytics = window as Window & { dataLayer?: unknown[] };
  (analytics.dataLayer ??= []).push({ event, ...metrics });
}

export default function GameBoard() {
  const [round, setRound] = useState(() => newRound(0, []));
  const [scores, setScores] = useState<Score[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState('Elige dos cartas para empezar.');
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const scoresDialog = useRef<HTMLDialogElement>(null);
  const victoryDialog = useRef<HTMLDialogElement>(null);
  const audio = useGameAudio();

  useEffect(() => {
    setScores(readScores());
    setRound(newRound(0, shuffleArray([...heroes, ...heroes])));
    heroes.forEach((hero) => { new Image().src = hero.image; });

    return () => {
      if (pending.current !== null) clearTimeout(pending.current);
    };
  }, []);

  const { id, deck, open, matched, attempts, streak, startedAt, finishedAt, isRecord, shuffling } = round;
  const won = finishedAt !== null;
  const checking = open.length === 2;

  useEffect(() => {
    if (startedAt === null || finishedAt !== null) return;
    const interval = setInterval(() => setElapsed(Date.now() - startedAt), 250);
    return () => clearInterval(interval);
  }, [startedAt, finishedAt]);

  function resetGame() {
    if (shuffling) return;
    if (pending.current !== null) {
      clearTimeout(pending.current);
      pending.current = null;
    }

    if (victoryDialog.current?.open) {
      victoryDialog.current.close();
      resetButton.current?.focus();
    }
    audio.cancelEffects();
    audio.playEffects('shuffle');
    setElapsed(0);

    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRound(newRound(id + 1, shuffleArray([...heroes, ...heroes]), animate));
    setStatus(animate ? 'Barajando las cartas…' : 'Elige dos cartas para empezar.');

    if (animate) {
      pending.current = setTimeout(() => {
        pending.current = null;
        setRound((current) => ({ ...current, shuffling: false }));
        setStatus('Elige dos cartas para empezar.');
      }, shuffleDuration);
    }
  }

  function flipCard(index: number) {
    if (shuffling || won || checking || open.includes(index) || matched.includes(index)) return;

    if (audio.musicOn) audio.startMusic();
    const now = Date.now();
    const next = { ...round, startedAt: startedAt ?? now, open: [...open, index] };
    if (startedAt === null) trackGame("memory_game_start");
    if (next.open.length === 1) {
      setRound(next);
      setStatus('Busca la pareja de esta carta.');
      audio.playEffects();
      return;
    }

    next.attempts += 1;

    if (deck[open[0]] !== deck[index]) {
      next.streak = 0;
      setRound(next);
      setStatus('Estas cartas son distintas.');
      audio.playEffects('miss');
      pending.current = setTimeout(() => {
        pending.current = null;
        setRound((current) => ({ ...current, open: [] }));
        setStatus('Prueba con otras dos cartas.');
      }, 950);
      return;
    }

    next.matched = [...matched, ...next.open];
    next.open = [];
    next.streak += 1;

    if (next.matched.length === deck.length) {
      next.finishedAt = now;
      trackGame("memory_game_complete", {
        attempts: next.attempts,
        play_time_sec: Math.floor((now - next.startedAt) / 1000),
      });
      next.isRecord = !scores.length || next.attempts < scores[0].score;
      const updatedScores = [...scores, { playerName: 'Jugador', score: next.attempts }]
        .sort((first, second) => first.score - second.score);
      setScores(updatedScores);
      saveScores(updatedScores);
      setStatus('¡Encontraste todos los pares!');
      audio.playEffects('win');
      pending.current = setTimeout(() => {
        pending.current = null;
        if (scoresDialog.current?.open) scoresDialog.current.close();
        victoryDialog.current?.showModal();
      }, 620);
    } else {
      setStatus(next.streak > 1 ? `¡${next.streak} pares seguidos!` : '¡Par encontrado!');
      audio.playEffects('match');
    }

    setRound(next);
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!grid.current) return;
    const columns = Number(getComputedStyle(grid.current).getPropertyValue('--columns'));
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    if ((offset === -1 && index % columns === 0) || (offset === 1 && index % columns === columns - 1)) return;
    (grid.current.children[index + offset] as HTMLButtonElement | undefined)?.focus();
  }

  const pairs = matched.length / 2;
  const time = formatTime(won && startedAt !== null ? finishedAt - startedAt : elapsed);

  return (
    <main className="game">
      <audio ref={audio.music} src="/audio/paseo-nocturno.mp3" preload="none" loop />

      <header className="game-header">
        <div className="brand">
          <span className="brand-mark"><GameIcon name="mark" /></span>
          <span>Mira el juego</span>
        </div>
        <div className="game-controls" role="group" aria-label="Controles del juego">
          <button type="button" className="control music-control" aria-label="Música" aria-pressed={audio.musicOn}
            title={audio.musicOn ? 'Silenciar música' : 'Activar música'} onClick={audio.toggleMusic}>
            <GameIcon name="music" /><span>Música</span>
          </button>
          <button type="button" className="control" aria-label="Efectos" aria-pressed={audio.effectsOn}
            title={audio.effectsOn ? 'Silenciar efectos' : 'Activar efectos'} onClick={audio.toggleEffects}>
            <GameIcon name={audio.effectsOn ? 'sound' : 'muted'} /><span>Efectos</span>
          </button>
          <button type="button" className="control records-control" aria-label="Récords" aria-haspopup="dialog"
            title="Ver récords" onClick={() => scoresDialog.current?.showModal()}>
            <GameIcon name="trophy" /><span>Récords</span>
          </button>
        </div>
      </header>

      <div className="game-layout">
        <section className="round-panel" aria-labelledby="game-title">
          <div className="round-intro">
            <h1 id="game-title">Memoria <span>de Héroes</span></h1>
            <p>Descubre los pares a tu ritmo.</p>
          </div>

          <div className="round-hud">
            <div className="pairs-stat">
              <div className="stat-label"><GameIcon name="cards" /> Pares</div>
              <strong>{pairs}<span>/{pairCount}</span></strong>
            </div>
            <progress aria-label="Pares encontrados" max={pairCount} value={pairs} />
            <dl className="stats">
              <div><dt><GameIcon name="attempts" /> Intentos</dt><dd>{attempts}</dd></div>
              <div><dt><GameIcon name="clock" /> Tiempo</dt><dd>{time}</dd></div>
              <div className={streak > 1 ? 'active-streak' : ''}><dt><GameIcon name="streak" /> Racha</dt><dd>{streak}</dd></div>
            </dl>
          </div>
          <div className="round-actions">
            <p className="round-status" role="status">{status}</p>
            <button ref={resetButton} type="button" className="reset-button" onClick={resetGame} aria-disabled={shuffling}>
              <GameIcon name="shuffle" /><span>{won ? 'Nueva partida' : 'Reiniciar'}</span>
            </button>
          </div>
        </section>

        <section className="board-stage" aria-label="Tablero de juego">
          <div className="board-frame">
            <div className="board-caption">
              <span><GameIcon name="grid" /> Tablero</span>
              <span>{pairCount * 2} cartas</span>
            </div>
            <div key={id} ref={grid} className="memory-grid" data-shuffling={shuffling} aria-busy={!deck.length || shuffling}>
              {deck.map((card, index) => (
                <Card
                  key={index}
                  image={card.image}
                  name={card.name}
                  index={index}
                  state={matched.includes(index) ? 'matched' : open.includes(index) ? checking ? 'mismatch' : 'open' : 'hidden'}
                  locked={shuffling || checking || won}
                  onClick={() => flipCard(index)}
                  onKeyDown={(event) => moveFocus(event, index)}
                />
              ))}
            </div>
          </div>
        </section>
      </div>

      <dialog ref={scoresDialog} className="game-dialog" aria-labelledby="scores-title">
        <form method="dialog">
          <button className="dialog-close" aria-label="Cerrar récords"><GameIcon name="close" /></button>
        </form>
        <div className="dialog-emblem"><GameIcon name="trophy" /></div>
        <h2 id="scores-title">Récords</h2>
        <ScoresTable scores={scores} />
      </dialog>

      <dialog ref={victoryDialog} className="game-dialog victory-dialog" aria-labelledby="victory-title">
        <form method="dialog">
          <button className="dialog-close" aria-label="Cerrar resultado"><GameIcon name="close" /></button>
        </form>
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 32 }, (_, i) => (
            <i key={i} style={{
              left: `${(i * 37) % 100}%`,
              backgroundColor: ['#c5afff', '#9ce5c9', '#f4c788', '#efa6c8'][i % 4],
              animationDelay: `${(i % 7) * 90}ms`,
              '--drift': `${(i % 5 - 2) * 12}px`,
            } as CSSProperties} />
          ))}
        </div>
        <div className="dialog-emblem"><GameIcon name="trophy" /></div>
        <h2 id="victory-title">{isRecord ? '¡Nuevo récord!' : '¡Victoria!'}</h2>
        <p className="dialog-copy">Encontraste los {pairCount} pares.</p>
        <dl className="result-stats">
          <div><dt>Intentos</dt><dd>{attempts}</dd></div>
          <div><dt>Tiempo</dt><dd>{time}</dd></div>
        </dl>
        <button type="button" className="reset-button" onClick={resetGame}>
          <GameIcon name="shuffle" /> Jugar otra vez
        </button>
      </dialog>
    </main>
  );
}
