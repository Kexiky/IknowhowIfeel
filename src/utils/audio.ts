let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/** Мягкий звук тибетской поющей чаши (Web Audio API, без внешних файлов). */
export function playSingingBowl(kind: 'soft' | 'end' = 'soft'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = kind === 'end' ? 5.2 : 3.4;
  const fundamental = kind === 'end' ? 216 : 288;
  const harmonics = [
    { ratio: 1, gain: kind === 'end' ? 0.16 : 0.1 },
    { ratio: 2.02, gain: kind === 'end' ? 0.05 : 0.03 },
    { ratio: 3.98, gain: kind === 'end' ? 0.02 : 0.015 },
  ];

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(1, now + 0.08);
  master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  master.connect(ctx.destination);

  for (const h of harmonics) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fundamental * h.ratio, now);
    g.gain.setValueAtTime(h.gain, now);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.1);
  }
}
