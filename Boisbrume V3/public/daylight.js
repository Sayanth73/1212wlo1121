// The sky follows public events only. A result may be followed by a Hunter
// or a succession, so hold the current light through those extra actions.
export function evening(game, previous = false) {
  if (!game) return false;
  if (game.night || game.phase === 'role') return true;
  if (game.phase==='hunter' && game.pendingHunters?.length) return false;
  if (['hunter','succession','ended'].includes(game.phase)) return previous;
  if (game.phase === 'voteResult') {
    if (game.lastDeaths?.some(death => death.reason === 'hunter')) return previous;
    return ['village','dictator'].includes(game.lastVote?.kind);
  }
  return false;
}

const clamp = n => Math.min(1,Math.max(0,n));
const smooth = u => u*u*(3-2*u);
const ramp = (a,b,t) => smooth(clamp((t-a)/(b-a)));

export const duskMs = 6200, dawnMs = 6400;

// An absolute clock keeps the animation independent of frame rate and avoids
// restarting the sunset on every hover or multiplayer state update.
export function createDaylight() {
  let target, start, duration, from, previousMorning;
  let startTurn, endTurn;
  function sample(now, reduced = false) {
    const u = reduced || !duration ? 1 : clamp((now-start)/duration);
    // Angle is independent of the colour curve. Take a fresh half-turn on
    // every completed change of phase, with soft starts and stops at the apex.
    const turn = startTurn + (endTurn-startTurn)*smooth(u);
    const dark = from + (target-from)*(.36*u+.64*smooth(u));
    const dawn = previousMorning + (1-target-previousMorning)*ramp(0,.9,Math.max(0,now-start)/1000);
    const glow = ramp(.035,.42,dark)*(1-ramp(.47,.83,dark));
    const blue = ramp(.47,.75,dark)*(1-ramp(.75,1,dark));
    const lamps = ramp(.15+.08*(1-dawn),.75,dark);
    const stars = ramp(.53,.98,dark);
    const sun = 1-ramp(.33,.65,dark);
    const moon = ramp(.5,.98,dark);
    return {turn,dark,dawn,glow,blue,lamps,stars,sun,moon};
  }
  function set(night, now, {instant=false, elapsed} = {}) {
    const next = Number(!!night);
    if (!instant && target === next) return;
    const current = target == null || instant ? null : sample(now);
    // Solo play skips the lobby. On direct entry or reconnection the phase
    // clock specifies how much of the opening sunset or sunrise has elapsed.
    const timed = Number.isFinite(elapsed);
    from = current?.dark ?? (timed ? 1-next : next);
    startTurn = current?.turn ?? from/2;
    // Once the bodies have crossed the horizon they keep moving forward.
    // Cancelling a preview before that point only undoes the short arc.
    const nextPeak = next/2;
    const crossed = Math.abs(from-next) >= .5;
    endTurn = nextPeak + (crossed ? Math.ceil : Math.round)(startTurn-nextPeak);
    previousMorning = current?.dawn ?? 1-next;
    target = next;
    duration = (next ? duskMs : dawnMs) * (crossed ? 1 : Math.abs(target-from));
    start = now - (timed ? Math.max(0,elapsed) : 0);
  }
  set(false,0);
  return {set,sample};
}
