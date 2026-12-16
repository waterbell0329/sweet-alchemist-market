import confetti from 'canvas-confetti';

const GOLD = ['#FFD700', '#FFF1A1', '#E8954A', '#FFFDF9'];

export function fireConfetti(intensity: 'normal' | 'big') {
  try {
    const base = { disableForReducedMotion: true, colors: GOLD, zIndex: 9999 };
    confetti({ ...base, particleCount: intensity === 'big' ? 180 : 110, spread: 90, origin: { y: 0.55 } });
    if (intensity === 'big') {
      const end = Date.now() + 1800;
      const frame = () => {
        confetti({ ...base, particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } });
        confetti({ ...base, particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
    }
  } catch {
    /* canvas unavailable */
  }
}
