// The server owns life, eligibility and permissions. Only the drawing of the
// funeral waits for a confirmed Hunter to finish their action.
export function waitingForShot(game,id) {
  return game?.phase==='hunter' && !!game.pendingHunters?.includes(id);
}
export function scenePlayers(game) {
  if (!game?.pendingHunters?.length || game.phase!=='hunter') return game?.players;
  return game.players.map(p=>waitingForShot(game,p.id)
    ? {...p,alive:true,awaiting:true,looking:false} : p);
}

export function departuresDue(before,game) {
  if(!before || !game)return [];
  return game.players.filter(p=>!p.alive && !waitingForShot(game,p.id) &&
    (before.players.some(old=>old.id===p.id && old.alive) || waitingForShot(before,p.id)))
    .map(p=>p.id);
}

// No movement for a secret action or a hover. Ignore the first snapshot on
// reconnect, and never let private wolf or vampire totals become gestures.
export function publicReaction(before,game) {
  if (!before || !game || game.night || game.phase==='ended') return null;
  const previous=new Map(before.players.map(p=>[p.id,p]));
  const fallen=game.players.find(p=>!p.alive && p.publicRole && previous.get(p.id)?.alive);
  if (fallen) return {kind:'eliminate',id:fallen.id};
  if (game.phase!=='vote' || before.phase!=='vote' || before.phaseStartedAt!==game.phaseStartedAt) return null;
  const accused=game.players.find(p=>p.alive && previous.has(p.id) && p.votes>(previous.get(p.id).votes??0));
  return accused ? {kind:'accuse',id:accused.id} : null;
}
