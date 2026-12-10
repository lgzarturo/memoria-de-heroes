import { useEffect, useRef, useState } from 'react';

type Cue = 'flip' | 'match' | 'miss' | 'win' | 'shuffle';
type Tone = [frequency: number, offset: number, length: number, volume: number];
const cues: Record<Cue, Tone[]> = {
  shuffle: Array.from({ length: 10 }, (_, i) => [230 + (i % 3) * 90, i * 0.045, 0.034, 0.055]),
  flip: [[415, 0, 0.08, 0.09], [622, 0.035, 0.07, 0.04]],
  match: [[523, 0.16, 0.28, 0.10], [659, 0.23, 0.31, 0.09], [784, 0.30, 0.36, 0.08]],
  miss: [[311, 0.17, 0.18, 0.08], [233, 0.27, 0.25, 0.07]],
  win: [[392, 0.16, 0.42, 0.10], [523, 0.26, 0.43, 0.10], [659, 0.36, 0.48, 0.09],
    [784, 0.47, 0.55, 0.09], [1047, 0.61, 0.78, 0.08], [659, 0.61, 0.82, 0.06], [523, 0.61, 0.85, 0.07]],
};

export function useGameAudio() {
  const music = useRef<HTMLAudioElement>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const effectsOutput = useRef<GainNode | null>(null);
  const soundNodes = useRef(new Set<OscillatorNode>());
  const musicRequested = useRef(false);
  const [musicOn, setMusicOn] = useState(true);
  const [effectsOn, setEffectsOn] = useState(true);

  useEffect(() => {
    const track = music.current;
    if (track) track.volume = 0.35;

    try {
      setMusicOn(localStorage.getItem('memory-game-music') !== 'off');
      setEffectsOn(localStorage.getItem('memory-game-effects') !== 'off');
    } catch {
      // Preferences apply in memory if storage is unavailable.
    }

    return () => {
      track?.pause();
      const context = audioContext.current;
      audioContext.current = null;
      effectsOutput.current = null;
      if (context) void context.close().catch(() => {});
    };
  }, []);

  function startMusic() {
    musicRequested.current = true;
    if (music.current?.paused && !document.hidden) {
      void music.current.play().catch(() => {});
    }
  }

  useEffect(() => {
    function syncVisibility() {
      if (document.hidden) music.current?.pause();
      else if (musicOn && musicRequested.current) startMusic();
    }
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, [musicOn]);

  function toggleMusic() {
    const enabled = !musicOn;
    setMusicOn(enabled);
    if (enabled) startMusic();
    else music.current?.pause();
    storePreference('memory-game-music', enabled);
  }

  function cancelEffects() {
    soundNodes.current.forEach((node) => node.stop());
    soundNodes.current.clear();
  }

  function toggleEffects() {
    const enabled = !effectsOn;
    setEffectsOn(enabled);
    if (!enabled) cancelEffects();
    storePreference('memory-game-effects', enabled);
  }

  function playEffects(outcome?: Exclude<Cue, 'flip'>) {
    if (!effectsOn) return;

    try {
      if (!audioContext.current) {
        const Audio = window.AudioContext
          ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Audio) return;
        const context = new Audio();
        const output = context.createGain();
        output.gain.value = 0.7;
        output.connect(context.destination);
        audioContext.current = context;
        effectsOutput.current = output;
      }

      const context = audioContext.current;
      if (context.state !== 'running') void context.resume().catch(() => {});

      const start = context.currentTime;
      const tones = outcome === 'shuffle' ? cues.shuffle : outcome ? [...cues.flip, ...cues[outcome]] : cues.flip;
      for (const [frequency, offset, length, volume] of tones) {
        const note = context.createOscillator();
        const envelope = context.createGain();
        const at = start + offset;
        note.type = outcome === 'shuffle' ? 'triangle' : 'sine';
        note.frequency.value = frequency;
        envelope.gain.setValueAtTime(0.001, at);
        envelope.gain.exponentialRampToValueAtTime(volume, at + 0.018);
        envelope.gain.exponentialRampToValueAtTime(0.001, at + length);
        note.connect(envelope).connect(effectsOutput.current!);
        soundNodes.current.add(note);
        note.onended = () => {
          soundNodes.current.delete(note);
          note.disconnect();
          envelope.disconnect();
        };
        note.start(at);
        note.stop(at + length);
      }
    } catch {
      // Play remains available on devices without an audio output.
    }
  }

  return { music, musicOn, effectsOn, startMusic, toggleMusic, toggleEffects, playEffects, cancelEffects };
}

function storePreference(key: string, enabled: boolean) {
  try {
    localStorage.setItem(key, enabled ? 'on' : 'off');
  } catch {
    // The current session still uses the selected preference.
  }
}
