// Public, deterministic weather. A room code and server timestamp are enough
// to reproduce the same episode after reconnecting on any client.
export const WEATHER_EPISODE_MS = 72_000;
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => {
  const x = clamp(value);
  return x * x * (3 - 2 * x);
};
export function hashWeather(seed = 'BOISBRUME', slot = 0) {
  let hash = 2166136261;
  for (const char of String(seed)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (slot | 0), 16777619);
  return (hash >>> 0) / 4294967296;
}
export function weatherAt({ weather = 'auto', now = 0, seed = 'BOISBRUME', flashes = true } = {}) {
  const time = Number.isFinite(now) ? Math.max(0, now) : 0;
  const episode = Math.floor(time / WEATHER_EPISODE_MS);
  const age = (time % WEATHER_EPISODE_MS) / WEATHER_EPISODE_MS;
  const selector = weather === 'auto'
    ? hashWeather(seed, episode) < .46 ? 'clear' : hashWeather(seed, episode) < .80 ? 'rain' : 'storm'
    : ['clear', 'rain', 'storm'].includes(weather) ? weather : 'clear';
  const intensity = selector === 'clear' ? 0 : weather === 'auto'
    ? smooth(age * 12) * smooth((1 - age) * 12)
    : 1;
  const wind = .35 + .65 * hashWeather(seed, Math.floor(time / 12000) + 500);
  // Lightning is a brief pulse determined by a 4.8 second public slot.
  const lightningSlot = Math.floor(time / 4800);
  const pulseAge = time % 4800;
  const strike = selector === 'storm' && flashes && intensity > .2 &&
    hashWeather(seed, lightningSlot + 80123) > .67;
  const lightning = strike ? intensity * (
    pulseAge < 95 ? smooth(pulseAge / 35) * (1 - smooth((pulseAge - 40) / 55)) :
      pulseAge > 160 && pulseAge < 290 ? .62 * smooth((pulseAge - 160) / 30) * (1 - smooth((pulseAge - 230) / 60)) : 0
  ) : 0;
  return { kind: selector, intensity, wind, lightning, lightningSlot, episode, age };
}
export function drawWeather2D(ctx, {
  width, height, t = 0, dark = 0, motion = 1, weather = 'auto',
  now = 0, flashes = true, seed = 'BOISBRUME', map = 'bois'
} = {}) {
  const state = weatherAt({ weather, now, seed, flashes: flashes && !!motion });
  const w = width ?? ctx.canvas.width, h = height ?? ctx.canvas.height;
  const rain = state.intensity;
  if (rain > .02) {
    const count = Math.round(36 + 110 * rain);
    const drift = state.wind * 12;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = map === 'neige' ? 'rgba(226,242,255,.34)' : 'rgba(181,215,241,.24)';
    ctx.lineWidth = Math.max(.7, Math.min(1.4, w / 900));
    ctx.beginPath();
    for (let index = 0; index < count; index++) {
      const a = hashWeather(seed, index * 3 + 410) * w;
      const b = hashWeather(seed, index * 3 + 411) * h;
      const speed = 200 + hashWeather(seed, index * 3 + 412) * 180;
      const phase = motion ? now / 1000 : t;
      const y = ((b + phase * speed) % (h + 25)) - 12;
      const x = (a + phase * drift + w * 5) % w;
      ctx.moveTo(x, y);
      ctx.lineTo(x - drift * .36, y + 12 + rain * 8);
    }
    ctx.stroke();
    ctx.restore();
  }
  if (dark > .25 && rain < .8) {
    ctx.save();
    const haze = ctx.createLinearGradient(0, h * .38, 0, h * .82);
    haze.addColorStop(0, 'rgba(130,162,178,0)');
    haze.addColorStop(1, `rgba(130,162,178,${Math.min(.11, dark * .08)})`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, h * .38, w, h * .44);
    ctx.restore();
  }
  if (state.lightning) {
    ctx.save();
    ctx.fillStyle = `rgba(219,234,255,${Math.min(.24, state.lightning * .24)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  return state;
}
