const phases = new Set(['captain', 'vote', 'tiebreak']);
const clamp = (x, max) => Math.max(-max, Math.min(max, x));
export const publicView = game => !!game?.me.alive && !game.night && phases.has(game.phase);

// A view change only becomes public after deliberate motion in this phase.
// In particular never send the last private direction when a ballot opens.
export function gazeSender() {
  let x, y, sent, at;
  return {
    reset(yaw, pitch) { x=yaw; y=pitch; sent=-Infinity; at=null; },
    sample(game, now, yaw, pitch) {
      if (!publicView(game) || now-sent<100 || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
      if (at!=null && at!==game.phaseStartedAt) return;
      const dx=Math.atan2(Math.sin(yaw-x),Math.cos(yaw-x));
      if (Math.abs(dx)<.012 && Math.abs(pitch-y)<.012) return;
      x=yaw; y=pitch; sent=now; at=game.phaseStartedAt;
      return {type:'look',phaseStartedAt:at,yaw,pitch};
    }
  };
}

// Head and shoulders pivot separately in character space. The eyes see the
// residual angle first, while the heavier shoulders catch up over time.
export function poseHead(a, yaw, pitch, dt, motion, idlePitch) {
  const head=a.head.rotation, shoulders=a.shoulders.rotation;
  const k=motion ? 1 : .65;
  const target=clamp(yaw,1.32)*k;
  const up=clamp(pitch,.67)*k;
  const ease=rate => 1-Math.exp(-dt*rate);
  const twist=Math.sign(target)*Math.max(0,Math.abs(target)-.36)*.37;
  shoulders.y+=(twist-shoulders.y)*ease(5.1);
  head.y+=(clamp(target-shoulders.y,1.03)+shoulders.y-head.y)*ease(13);
  head.x+=(up+idlePitch-head.x)*ease(15);
  head.z+=(-.044*head.y*motion-head.z)*ease(8);
}
