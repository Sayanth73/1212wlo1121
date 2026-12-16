// Only the public event and seat numbers affect the performance. The caller
// owns visibility, phase changes and the final blend with a speaker's gaze.
export function createReactions() {
  let target = null, started = 0, elimination = false;
  function clear() { target = null; }
  return {
    clear,
    get target() { return target; },
    trigger(kind, id, avatars, now) {
      clear();
      if (kind !== 'accuse' && kind !== 'eliminate') return;
      target = avatars.get(id) ?? null;
      started = now;
      elimination = kind === 'eliminate';
    },
    sample(a, now, motion) {
      if (!target || !motion || !a.alive || a.idle) return null;
      const self = target === a;
      if (self && elimination) return null;
      const key = a.seat * 17 + target.seat * 7;
      const delay = self ? 45 : 90 + key % 11 * 32;
      const time = now - started - delay;
      const duration = elimination ? 1730 : 1130;
      if (time <= 0 || time >= duration) return null;
      // A quick intake of breath, then a longer release.
      const attack = self ? 160 : 210 + key % 3 * 52;
      const phase = time < attack ? time/attack : (duration-time)/(duration-attack);
      const intensity = phase * phase * (3-2*phase) *
        (self ? 1 : (.58 + key % 5 * .1) * (elimination ? 1 : .78));
      const attentive = !a.looking && !self && key % 4 !== 0;
      return {
        intensity,
        turn: attentive ? intensity * .54 : 0,
        pitch: a.looking ? 0 : intensity * (self ? .094 : elimination ? -.106 : .048),
        startled: self || elimination || key % 3 === 0,
      };
    },
  };
}
