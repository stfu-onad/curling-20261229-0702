// Sheet geometry and tuning for House & Hammer, in metres.
// The sheet runs left (hack) to right (house), seen from above.
export const SHEET = {
  length: 44,          // playable x span, hack end to back boards
  halfWidth: 2.375,    // 4.75 m wide sheet
  hackX: 2.2,          // delivery point
  nearHogX: 8.6,       // stone must be released before here (flavour line)
  farHogX: 29.6,       // stone must fully cross this to stay in play
  teeX: 36,            // centre of the house
  backX: 37.95,        // back line: fully past it is out
  houseR: 1.83,        // 12-foot ring radius
  rings: [1.83, 1.22, 0.61, 0.15],
  stoneR: 0.145,
};
export const ICE = {
  friction: 0.55,      // m/s^2 sliding deceleration, pebbled ice
  sweepFactor: 0.9,    // friction multiplier while sweeping hard
  curl: 0.055,         // lateral accel scale from handle rotation
  restitution: 0.93,   // stone-on-stone bounciness
  stopSpeed: 0.02,
};
export const TEAMS = [
  { id: 0, name: 'You', short: 'RED', handle: '#d7263d', dark: '#8f1626', light: '#ff7a8a' },
  { id: 1, name: 'Rival', short: 'YEL', handle: '#f2b705', dark: '#9a7303', light: '#ffd94d' },
];
export const WEIGHTS = [
  { name: 'Guard', speed: 5.55 },
  { name: 'Draw', speed: 6.15 },
  { name: 'Hack', speed: 6.75 },
  { name: 'Takeout', speed: 7.9 },
  { name: 'Peel', speed: 9.2 },
];
// Speed a stone needs to stop at distance d under plain friction.
export function speedToStopAt(distance) {
  return Math.sqrt(2 * ICE.friction * Math.max(0, distance));
}
export function stopDistance(speed) {
  return (speed * speed) / (2 * ICE.friction);
}
