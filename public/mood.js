// Only visible deaths change the scenery. Pending night actions, chat, votes
// and role-specific state must have no effect on the environment.
export function villageDread(game) {
  if (!game?.players?.length || game.phase==='ended') return 0;
  const lost=game.players.filter(p=>p.alive===false && p.publicRole).length;
  return Math.min(1,lost/Math.max(2,game.players.length*.7));
}
