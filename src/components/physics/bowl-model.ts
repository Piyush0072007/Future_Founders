// The rendering model is deliberately independent of the creative briefs.
export type BowlQuality = {
  ballCount: number;
  dpr: number;
  sphereSegments: number;
  glassSegments: number;
};
export const BALL_RADIUS = 0.27;
export const PHYSICS_STEP = 1 / 60;
export const BOWL_PROFILE: readonly [number, number][] = [
  [0.72, 0.16], [0.92, 0.28], [1.14, 0.48], [1.36, 0.76],
  [1.54, 1.10], [1.67, 1.44], [1.70, 1.73], [1.66, 1.98],
];

export function chooseBowlQuality(mobile: boolean, lowPower: boolean, devicePixelRatio: number): BowlQuality {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return {
    ballCount: mobile ? (lowPower ? 8 : 10) : (lowPower ? 18 : 20),
    dpr: Math.min(dpr, lowPower ? 1 : 1.5),
    sphereSegments: lowPower || mobile ? 20 : 28,
    glassSegments: lowPower || mobile ? 36 : 56,
  };
}

// Seven per tier (one in the middle, six around it), with safe initial
// separation and a height-dependent ring radius matching the glass profile.
export function startingBallPositions(count: number): [number, number, number][] {
  if (!Number.isInteger(count) || count < 1 || count > 24) throw new RangeError('1–24 balls expected');
  return Array.from({length: count}, (_, i) => {
    const layer = Math.floor(i / 7);
    const slot = i % 7;
    const y = 0.72 + layer * 0.57;
    if (slot === 0) return [0, y, 0];
    const angle = (slot - 1) * Math.PI / 3 + (layer % 2) * Math.PI / 6;
    const radius = 0.66 + Math.min(layer, 1) * 0.27;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });
}

export function shakeOffset(elapsed: number): {x: number; y: number; z: number} {
  const t = Math.max(0, Math.min(1, elapsed / 0.48));
  const envelope = (1 - t) * Math.sin(Math.PI * t);
  return {x: Math.sin(t * Math.PI * 5) * envelope * 0.24, y: Math.sin(t * Math.PI) * envelope * 0.05, z: Math.cos(t * Math.PI * 4) * envelope * 0.13};
}
