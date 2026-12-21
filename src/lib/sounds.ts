/**
 * Zero-dependency sweet UI notification chimes via Web Audio API.
 * Safe across all browsers — never throws or blocks if audio is muted/restricted.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

/** Sweet ascending chime when adding an item to cart */
export function playAddToCartSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 587.33, 0, 0.16, 0.09, 'sine');     // D5
    playTone(ctx, 880.0, 0.075, 0.24, 0.075, 'triangle'); // A5
  } catch {
    // ignore
  }
}

/** Crisp soft click/pop for Buy Now & payment card switches */
export function playSelectSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 659.25, 0, 0.09, 0.055, 'sine'); // E5
  } catch {
    // ignore
  }
}

/** Warm joyful chord when order is confirmed */
export function playOrderSuccessSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 523.25, 0, 0.28, 0.09, 'sine');      // C5
    playTone(ctx, 659.25, 0.09, 0.3, 0.085, 'sine');   // E5
    playTone(ctx, 783.99, 0.18, 0.36, 0.085, 'sine');  // G5
    playTone(ctx, 1046.5, 0.28, 0.48, 0.07, 'triangle'); // C6
  } catch {
    // ignore
  }
}

/** Gentle low tap for invalid promo code or form notice */
export function playErrorSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 260, 0, 0.11, 0.06, 'triangle');
    playTone(ctx, 210, 0.09, 0.16, 0.05, 'triangle');
  } catch {
    // ignore
  }
}
