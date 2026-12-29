// Lanternlight Curling Club — shared constants.
// A lantern-lit mountain rink, drawn entirely with canvas code. The sheet is
// compressed lengthwise (a stylised top-down view) so the hack, both hog
// lines and the whole house fit one 1280x800 frame without scrolling.

export const W = 1280;
export const H = 800;

// Sheet geometry (pixels, logical canvas space).
export const SHEET = {
  x: 356, y: 34, w: 568, h: 732,          // ice rectangle
  cx: 640,                                 // centre line x
  houseY: 196,                             // tee / button y
  houseR: 122,                             // 12-foot ring radius
  hogY: 452,                               // far hog line (stones must cross it)
  nearHogY: 648,                           // near hog line, by the delivery end
  backY: 74,                               // back line behind the house
  hackY: 714,                              // delivery hack
};
export const STONE_R = 19;
export const STONES_PER_TEAM = 6;
export const ENDS = 4;

// Physics tuning (pixels / seconds).
export const FRICTION = 52;        // sliding deceleration on unswept ice
export const SWEPT_FRICTION = 0.52; // friction multiplier while sweeping
export const CURL_BASE = 15;        // lateral curl acceleration scale
export const RESTITUTION = 0.93;    // stone-on-stone bounciness
export const MIN_SPEED = 4;         // below this a stone is at rest
export const POWER_MIN = 130;       // weakest delivery (a soft guard)
export const POWER_MAX = 430;       // heaviest takeout weight

// The two clubs. Amber = the player ("You"), teal = the house skip.
export const TEAMS = [
  { id: 0, name: 'YOU', club: 'Amber Lanterns', short: 'AMB',
    main: '#f59e0b', dark: '#b45309', light: '#fcd34d', ink: '#451a03' },
  { id: 1, name: 'MIRA', club: 'Teal Pines', short: 'TEAL',
    main: '#14b8a6', dark: '#0f766e', light: '#5eead4', ink: '#042f2e' },
];

export const DIFFICULTIES = [
  { id: 'club', label: 'CLUB NIGHT', aimErr: 0.030, powerErr: 0.055,
    blurb: 'Mira is friendly. Learn the ice.' },
  { id: 'league', label: 'LEAGUE', aimErr: 0.017, powerErr: 0.032,
    blurb: 'A real match. Every stone counts.' },
  { id: 'champ', label: 'CHAMPIONSHIP', aimErr: 0.008, powerErr: 0.016,
    blurb: 'Mira rarely misses. Bring your best.' },
];

// Deterministic RNG (mulberry32) so ?shot= scenes and seeded games repeat.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
