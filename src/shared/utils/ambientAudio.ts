import type { AmbientSoundId } from '../store/usePomodoroStore.ts';

export function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as typeof window & { webkitAudioContext?: typeof AudioContext };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export function triggerHaptic(durationMs = 16): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(durationMs);
  }
}

class AmbientAudioController {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private currentMode: AmbientSoundId = 'off';
  private teardownTimer: number | null = null;

  setMode(mode: AmbientSoundId, active: boolean): void {
    const targetMode: AmbientSoundId = active ? mode : 'off';
    if (targetMode === 'off') {
      this.stop();
      return;
    }
    if (this.currentMode === targetMode && this.source && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    this.disposeNodesImmediate();
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (targetMode === 'rain') {
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.5;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);

    if (targetMode === 'rain') {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 950;
      band.Q.value = 0.7;

      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 2400;

      source.connect(band);
      band.connect(low);
      low.connect(gain);
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.25);
    } else {
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 360;

      source.connect(low);
      low.connect(gain);
      gain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.25);
    }

    gain.connect(ctx.destination);
    source.start();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    this.ctx = ctx;
    this.source = source;
    this.gainNode = gain;
    this.currentMode = targetMode;
  }

  stop(): void {
    if (!this.ctx || !this.gainNode) {
      this.disposeNodesImmediate();
      return;
    }
    if (this.teardownTimer !== null) {
      window.clearTimeout(this.teardownTimer);
      this.teardownTimer = null;
    }
    const ctx = this.ctx;
    const gain = this.gainNode;
    const now = ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    } catch {
      this.disposeNodesImmediate();
      return;
    }
    this.currentMode = 'off';
    this.teardownTimer = window.setTimeout(() => {
      this.teardownTimer = null;
      if (this.ctx === ctx) {
        this.disposeNodesImmediate();
      }
    }, 280);
  }

  private disposeNodesImmediate(): void {
    if (this.teardownTimer !== null) {
      window.clearTimeout(this.teardownTimer);
      this.teardownTimer = null;
    }
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
      }
      this.source = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
      }
      this.gainNode = null;
    }
    if (this.ctx) {
      const closing = this.ctx;
      this.ctx = null;
      void closing.close().catch(() => {});
    }
    this.currentMode = 'off';
  }
}

export const ambientAudioController = new AmbientAudioController();
