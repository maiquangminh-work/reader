import { useEffect, useState } from 'react';

function buildFlatBars(bars: number): number[] {
  return Array.from({ length: bars }, () => 0.16);
}

export function useAudioWaveform(
  stream: MediaStream | null,
  active: boolean,
  bars = 7
): number[] {
  const [levels, setLevels] = useState<number[]>(() => buildFlatBars(bars));

  useEffect(() => {
    if (!active || !stream || typeof window === 'undefined') {
      setLevels(buildFlatBars(bars));
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    let rafId = 0;

    const sample = () => {
      analyser.getByteFrequencyData(data);
      const bucketSize = Math.max(1, Math.floor((data.length * 0.75) / bars));
      const next: number[] = [];
      for (let i = 0; i < bars; i++) {
        let sum = 0;
        const start = i * bucketSize;
        for (let j = 0; j < bucketSize; j++) {
          sum += data[start + j] ?? 0;
        }
        const avg = sum / (bucketSize * 255);
        next.push(Math.min(1, Math.max(0.16, avg * 1.45 + 0.12)));
      }
      setLevels(next);
      rafId = window.requestAnimationFrame(sample);
    };

    rafId = window.requestAnimationFrame(sample);

    return () => {
      window.cancelAnimationFrame(rafId);
      try {
        source.disconnect();
        analyser.disconnect();
      } catch {
        void 0;
      }
      void ctx.close().catch(() => {});
    };
  }, [stream, active, bars]);

  return levels;
}
