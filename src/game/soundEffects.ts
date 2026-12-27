let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // Ignore autoplay restriction errors
    });
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  endFreq?: number,
) {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export function playPowerUpSurge(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 330, 0, 0.16, 'sine', 0.07, 440);
  playTone(ctx, 440, 0.08, 0.18, 'triangle', 0.065, 659.25);
  playTone(ctx, 659.25, 0.16, 0.28, 'sine', 0.07);
}

export function playVideoCompleteChime(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.22, 'triangle', 0.065);
  playTone(ctx, 659.25, 0.1, 0.22, 'triangle', 0.065);
  playTone(ctx, 783.99, 0.2, 0.35, 'sine', 0.07);
}

export function playDoorUnlockWhoosh(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  // Pneumatic slide + positive latch chime
  playTone(ctx, 180, 0, 0.32, 'sawtooth', 0.028, 75);
  playTone(ctx, 523.25, 0.18, 0.18, 'sine', 0.07);
  playTone(ctx, 659.25, 0.28, 0.2, 'sine', 0.07);
  playTone(ctx, 1046.5, 0.38, 0.42, 'triangle', 0.075);
}

export function playGuardianFanfare(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 392.0, 0, 0.18, 'triangle', 0.07);
  playTone(ctx, 523.25, 0.12, 0.18, 'triangle', 0.07);
  playTone(ctx, 659.25, 0.24, 0.22, 'triangle', 0.075);
  playTone(ctx, 783.99, 0.36, 0.55, 'sine', 0.085);
}

export function playErrorThud(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 165, 0, 0.18, 'sawtooth', 0.04, 110);
}

export function playUiTick(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 620, 0, 0.045, 'triangle', 0.035, 760);
}

export function playCorrectPing(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 587.33, 0, 0.11, 'sine', 0.055);
  playTone(ctx, 880, 0.06, 0.18, 'triangle', 0.06);
}

export function playElevatorRide(enabled: boolean, goingUp: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  // Soft hydraulic door latch + smooth rising/descending shaft hum
  playTone(ctx, 130, 0, 0.18, 'triangle', 0.045, 95);
  playTone(
    ctx,
    goingUp ? 110 : 195,
    0.12,
    0.95,
    'sine',
    0.032,
    goingUp ? 220 : 105,
  );
}

export function playElevatorArrive(enabled: boolean) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  // Classic twin-tone elevator arrival ding
  playTone(ctx, 783.99, 0, 0.28, 'sine', 0.07);
  playTone(ctx, 1046.5, 0.14, 0.45, 'triangle', 0.065);
}
