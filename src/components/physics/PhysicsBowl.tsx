import {Component, lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import type {ErrorInfo, ReactNode} from 'react';
import {BOWL_SHAKE_EVENT} from '../../interactions/bowl-bridge';
import {chooseBowlQuality} from './bowl-model';
import type {BowlQuality} from './bowl-model';

// Import three.js, Fiber and Rapier only after hydration, visibility and
// capability gates. The SSR output is merely an empty reserved visual layer.
const PhysicsBowlScene = lazy(() => import('./PhysicsBowlScene'));

class BowlErrorBoundary extends Component<{children: ReactNode; onFailure: (reason?: string) => void}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true};}
  componentDidCatch(_error: Error, _info: ErrorInfo) {this.props.onFailure(String(_error));}
  render() {return this.state.failed ? null : this.props.children;}
}

function supportsWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const context = probe.getContext('webgl2', {antialias: false, powerPreference: 'low-power'});
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {return false;}
}

type ConnectionNavigator = Navigator & {connection?: {saveData?: boolean}; deviceMemory?: number};

export default function PhysicsBowl() {
  const host = useRef<HTMLDivElement>(null);
  const [quality, setQuality] = useState<BowlQuality | null>(null);
  const [active, setActive] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sequence, setSequence] = useState(0);
  const onReady = useCallback(() => setReady(true), []);
  const onFailure = useCallback((reason = "WebGL renderer unavailable") => {
    console.warn("Future Founders bowl fallback:", reason);
    const stack = host.current?.closest<HTMLElement>('[data-bowl-stack]');
    if (stack) {
      delete stack.dataset.physicsReady;
      stack.dataset.physicsStatus = 'fallback';
      stack.dataset.physicsReason = reason;
      stack.dataset.physicsActive = 'false';
    }
    setReady(false);
    setFailed(true);
  }, []);

  useEffect(() => {
    const stack = host.current?.closest<HTMLElement>('[data-bowl-stack]');
    if (!stack) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = matchMedia('(max-width: 800px), (pointer: coarse)');
    const nav = navigator as ConnectionNavigator;
    let inView = false;
    let capable: boolean | undefined;
    const sync = () => {
      const visible = inView && !document.hidden;
      setActive(visible && !motion.matches && !nav.connection?.saveData);
      if (motion.matches || nav.connection?.saveData) {
        delete stack.dataset.physicsReady;
        stack.dataset.physicsStatus = 'fallback';
        setReady(false);
        setQuality(null);
        setLoaded(false);
        return;
      }
      if (!visible) return;
      capable ??= supportsWebGL();
      if (!capable) {setFailed(true); stack.dataset.physicsStatus = 'fallback';return;}
      const weak = (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4) || (nav.deviceMemory !== undefined && nav.deviceMemory <= 4);
      setQuality(previous => previous ?? chooseBowlQuality(mobile.matches, weak, devicePixelRatio));
    };
    // Astro's client:visible loads this component only after the bowl enters
    // the viewport. This observer also pauses both render and simulation later.
    if (!('IntersectionObserver' in window)) {setFailed(true);return;}
    const observer = new IntersectionObserver(entries => {
      const entry = entries[0];
      inView = !!entry?.isIntersecting && entry.intersectionRatio > 0;
      sync();
    }, {threshold: [0, .01]});
    observer.observe(stack);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
      delete stack.dataset.physicsReady;
      delete stack.dataset.physicsActive;
      delete stack.dataset.physicsStatus;
      delete stack.dataset.physicsBallCount;
    };
  }, []);

  // Don't start the heavy dynamic import while scrolling through an offscreen
  // section. The original button remains responsive during the idle wait.
  useEffect(() => {
    if (!active || !quality || loaded || failed) return;
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => setLoaded(true), {timeout: 1000});
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setLoaded(true), 160);
    return () => window.clearTimeout(id);
  }, [active, quality, loaded, failed]);

  useEffect(() => {
    const stack = host.current?.closest<HTMLElement>('[data-bowl-stack]');
    if (!stack) return;
    const available = ready && loaded && !!quality && !failed;
    if (available) stack.dataset.physicsReady = '';
    else delete stack.dataset.physicsReady;
    stack.dataset.physicsActive = String(available && active);
    stack.dataset.physicsStatus = failed || !quality ? 'fallback' : available ? 'ready' : 'loading';
    if (available && quality) stack.dataset.physicsBallCount = String(quality.ballCount);
    else delete stack.dataset.physicsBallCount;
    if (!available || !active) return;
    const shake = (e: Event) => {
      // preventDefault is an acknowledgement, not a cancellation of the draw.
      e.preventDefault();
      setSequence(previous => previous + 1);
    };
    stack.addEventListener(BOWL_SHAKE_EVENT, shake);
    return () => stack.removeEventListener(BOWL_SHAKE_EVENT, shake);
  }, [ready, loaded, active, quality, failed]);

  // A slow or failed WASM/renderer init must never replace the fallback photo.
  useEffect(() => {
    if (!loaded || ready || !active || failed) return;
    const id = window.setTimeout(() => onFailure("Renderer initialization timed out"), 20000);
    return () => window.clearTimeout(id);
  }, [loaded, ready, active, failed, onFailure]);

  return <div className="physics-bowl-host" ref={host} aria-hidden="true">
    {loaded && quality && !failed && (
      <BowlErrorBoundary onFailure={onFailure}>
        <Suspense fallback={null}>
          <PhysicsBowlScene quality={quality} active={active} sequence={sequence} onReady={onReady} onFailure={onFailure} />
        </Suspense>
      </BowlErrorBoundary>
    )}
  </div>;
}
