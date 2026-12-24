import { useEffect, useRef, useState } from 'react';
import { getAudioContextCtor } from '../utils/ambientAudio.ts';

function buildFlatBars(bars: number): number[] {
  return Array.from({ length: bars }, () => 0.16);
}

export function useAudioWaveform(
  stream: MediaStream | null,
  active: boolean,
  bars = 7
): number[] {
  const [levels, setLevels] = useState<number[]>(() => buildFlatBars(bars));
  const lastRef = useRef<number[]>(buildFlatBars(bars));

  useEffect(() => {
    if (!active || !stream || typeof window === 'undefined') {
      const flat = buildFlatBars(bars);
      lastRef.current = flat;
      setLevels(flat);
      return;
    }

    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let rafId = 0;

    try {
      ctx = new AudioCtx();
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
    } catch {
      if (ctx) {
        void ctx.close().catch(() => {});
      }
      return;
    }

    const activeAnalyser = analyser;
    const data = new Uint8Array(activeAnalyser.frequencyBinCount);
    let lastEmit = 0;

    const sample = (now: number) => {
      if (now - lastEmit >= 50) {
        lastEmit = now;
        activeAnalyser.getByteFrequencyData(data);
        const bucketSize = Math.max(1, Math.floor((data.length * 0.75) / bars));
        const next: number[] = [];
        let changed = false;
        for (let i = 0; i < bars; i++) {
          let sum = 0;
          const start = i * bucketSize;
          for (let j = 0; j < bucketSize; j++) {
            sum += data[start + j] ?? 0;
          }
          const avg = sum / (bucketSize * 255);
          const value = Math.round(Math.min(1, Math.max(0.16, avg * 1.45 + 0.12)) * 100) / 100;
          if (Math.abs(value - (lastRef.current[i] ?? 0.16)) >= 0.04) {
            changed = true;
          }
          next.push(value);
        }
        if (changed) {
          lastRef.current = next;
          setLevels(next);
        }
      }
      rafId = window.requestAnimationFrame(sample);
    };

    rafId = window.requestAnimationFrame(sample);

    return () => {
      window.cancelAnimationFrame(rafId);
      try {
        source?.disconnect();
        analyser?.disconnect();
      } catch {
      }
      if (ctx) {
        void ctx.close().catch(() => {});
      }
    };
  }, [stream, active, bars]);

  return levels;
}
