// A stylized great circle shared by the sun and moon. Noon points towards the
// village's familiar southern skyline. The orbit is tilted so the bodies rise
// at opposite horizons and travel sideways across the sky.
const altitude = 0.434;
const horizontal = Math.sqrt(1 - altitude * altitude);
const azimuth = Math.atan2(0.415, 0.799);
const noon = Object.freeze([
  horizontal * Math.sin(azimuth),
  altitude,
  -horizontal * Math.cos(azimuth),
]);
// Horizontal tangent at noon. Positive X gives the sun a clear east-to-west
// traverse in the default view, while keeping its noon height stationary.
const sunset = Object.freeze([
  Math.cos(azimuth),
  0,
  Math.sin(azimuth),
]);

export function orbitAt(turn) {
  const angle = 2 * Math.PI * turn;
  const along = Math.cos(angle);
  const across = Math.sin(angle);
  const sun = noon.map((axis, i) => axis * along + sunset[i] * across);
  return { sun, moon: sun.map(value => -value) };
}

// Fixed mode keeps the same point on the sky dome. Separate fades leave a
// short band of twilight and prevent the two disks from overlapping.
export function skyBodies({turn, dark}, fixed = false) {
  const fade = t => {
    const x = Math.min(1, Math.max(0, t));
    return x*x*(3-2*x);
  };
  if (fixed) return {
    sun:noon, moon:noon,
    sunOpacity:fade((.49-dark)/.26), moonOpacity:fade((dark-.51)/.26)
  };
  const {sun,moon}=orbitAt(turn);
  return {sun,moon, sunOpacity:fade((sun[1]+.06)/.13), moonOpacity:fade((moon[1]+.08)/.165)};
}
