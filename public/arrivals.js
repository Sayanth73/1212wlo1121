// Local coordinates of the boots. Each row is a double-support pose.
// The third stride clears the lip of the plinth before moving forward.
const floor = .593 - .94;
const poses = [
  [1.68, 1.68, floor, floor],
  [1.36, 1.68, floor, floor],
  [1.36, 1.04, floor, floor],
  [.4, 1.04, 0, floor],
  [.4, 0, 0, 0],
  [0, 0, 0, 0],
];
const stepMs = 295;

function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t*t*(3-2*t);
}

function walk({character, legs, leftArm, rightArm}, phase) {
  const i = Math.floor(phase);
  const t = phase-i;
  const from = poses[i], to = poses[i+1];
  const climbing = i === 2 || i === 3;
  const reach = smooth(climbing ? (t-.28)/.72 : t);
  const rise = climbing ? smooth(t/.44) : 0;
  const lift = Math.sin(Math.PI*t);
  const left = from[0]+(to[0]-from[0])*reach;
  const right = from[1]+(to[1]-from[1])*reach;
  const leftY = from[2]+(to[2]-from[2])*rise;
  const rightY = from[3]+(to[3]-from[3])*rise;
  const body = character.position;
  body.z = (left+right)*.5;
  // Keep the coat over the supporting leg until the second boot lifts.
  body.y = rightY + (leftY-rightY)*.27 + .026*lift;
  body.x = (i%2 ? -1 : 1)*.035*lift;

  // Keep the planted boot stationary as the weight shifts.
  legs[0].position.set(-body.x, leftY-body.y+(i%2 ? 0 : .095*lift), left-body.z);
  legs[1].position.set(-body.x, rightY-body.y+(i%2 ? .095*lift : 0), right-body.z);
  // Shoulder travel leaves the speaking and idle rotations intact.
  leftArm.position.z = (right-left)*.11;
  rightArm.position.z = -leftArm.position.z;
}

function reset({character, legs, leftArm, rightArm}) {
  character.position.set(0,0,0);
  for (const leg of legs) leg.position.set(0,0,0);
  leftArm.position.z = rightArm.position.z = 0;
}

export function createArrivals() {
  const seen = new Set();
  const walking = new Map();
  let inLobby = false;
  let dirty = false;

  function sync(lobby, players, avatars, now) {
    for (const [id, entry] of walking) {
      if (lobby && avatars.get(id) === entry.avatar && players.some(p => p.id === id)) continue;
      reset(entry.avatar);
      walking.delete(id);
      dirty = true;
    }
    if (!lobby) {
      seen.clear();
      inLobby = false;
      return;
    }
    for (const {id} of players) {
      if (id == null || seen.has(id)) continue;
      seen.add(id);
      const avatar = avatars.get(id);
      if (inLobby && avatar?.root.visible !== false && avatar?.character) {
        walking.set(id, {avatar, start:now});
      }
    }
    inLobby = true;
  }

  function update(now, motion) {
    const changed = dirty || walking.size > 0;
    dirty = false;
    for (const [id, {avatar, start}] of walking) {
      const phase = Math.max(0, (now-start)/stepMs);
      if (!motion || phase >= poses.length-1) {
        reset(avatar);
        walking.delete(id);
      } else {
        walk(avatar, phase);
      }
    }
    return changed;
  }

  return {sync, update};
}
