// Keep the curtains closed until most of the stage is within the usable viewport.
// For a stage taller than the screen, use the available screen height as the denominator.
export const FOUNDER_REVEAL_MS = 2700;
export const FOUNDER_REVEAL_DELAY_MS = 300;
export function visibleStageFraction(top: number, height: number, viewportHeight: number, stickyHeight = 0): number {
  const usable = Math.max(0, viewportHeight - stickyHeight);
  const denominator = Math.min(height, usable);
  if (denominator <= 0) return 0;
  const intersection = Math.max(0, Math.min(top + height, viewportHeight) - Math.max(top, stickyHeight));
  return Math.min(1, intersection / denominator);
}
export function curtainProgress(elapsed: number): number {
  const t = Math.min(1, Math.max(0, (elapsed - FOUNDER_REVEAL_DELAY_MS) / FOUNDER_REVEAL_MS));
  return t * t * (3 - 2 * t);
}
