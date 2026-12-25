// Only the existing DOM draw controller chooses the brief. The optional
// physics layer may acknowledge a shake; it never controls the randomizer.
export const BOWL_SHAKE_EVENT = 'ff:bowl-shake';
export function requestPhysicsShake(button: EventTarget): boolean {
  return !button.dispatchEvent(new CustomEvent(BOWL_SHAKE_EVENT, {bubbles: true, cancelable: true}));
}
