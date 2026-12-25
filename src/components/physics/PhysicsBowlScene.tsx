import {useEffect, useLayoutEffect, useMemo, useRef, Suspense} from 'react';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Physics, RigidBody, BallCollider, CylinderCollider, CuboidCollider, TrimeshCollider, useBeforePhysicsStep} from '@react-three/rapier';
import type {RapierRigidBody} from '@react-three/rapier';
import * as THREE from 'three';
import {BALL_RADIUS, BOWL_PROFILE, PHYSICS_STEP, startingBallPositions, shakeOffset} from './bowl-model';
import type {BowlQuality} from './bowl-model';

type SceneProps = {quality: BowlQuality; active: boolean; sequence: number; onReady: () => void; onFailure: () => void};

function CameraRig() {
  const {camera, size, invalidate} = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    camera.position.set(4.4, 3.25, 6.8);
    camera.lookAt(0, 1.37, 0);
    camera.zoom = Math.max(1, Math.min(size.width / 5.1, size.height / 4.35));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

function SceneReady({onReady, onFailure}: Pick<SceneProps, 'onReady' | 'onFailure'>) {
  const {gl} = useThree();
  const frames = useRef(0);
  useFrame(() => {
    // Physics is inside Suspense; this only runs once its world and meshes exist.
    if (frames.current < 2 && ++frames.current === 2) onReady();
  });
  useEffect(() => {
    const lost = (e: Event) => {e.preventDefault(); onFailure();};
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => gl.domElement.removeEventListener('webglcontextlost', lost);
  }, [gl, onFailure]);
  return null;
}

function GroundShadow() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const gradient = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
    gradient.addColorStop(0, 'rgba(94,56,31,0.29)');
    gradient.addColorStop(.55, 'rgba(94,56,31,0.12)');
    gradient.addColorStop(1, 'rgba(94,56,31,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 96, 96);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => map?.dispose(), [map]);
  if (!map) return null;
  return <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0.003, 0]}>
    <planeGeometry args={[5, 4.1]} />
    <meshBasicMaterial map={map} transparent depthWrite={false} />
  </mesh>;
}

function BowlWorld({quality, sequence}: Pick<SceneProps, 'quality' | 'sequence'>) {
  const bowl = useRef<RapierRigidBody>(null);
  const balls = useRef<(RapierRigidBody | null)[]>([]);
  const positions = useMemo(() => startingBallPositions(quality.ballCount), [quality.ballCount]);
  const geometry = useMemo(() => new THREE.SphereGeometry(BALL_RADIUS, quality.sphereSegments, Math.max(12, quality.sphereSegments - 8)), [quality.sphereSegments]);
  const wallGeometry = useMemo(() => new THREE.LatheGeometry(BOWL_PROFILE.map(([r,y]) => new THREE.Vector2(r, y)), quality.glassSegments), [quality.glassSegments]);
  const wallCollider = useMemo<[Float32Array, Uint32Array]>(() => {
    const mesh = new THREE.LatheGeometry(BOWL_PROFILE.map(([r,y]) => new THREE.Vector2(r, y)), 36);
    const vertices = new Float32Array(mesh.attributes.position.array);
    const indices = new Uint32Array(mesh.index!.array);
    mesh.dispose();
    return [vertices, indices];
  }, []);
  const [ivory, orange] = useMemo(() => [
    new THREE.MeshStandardMaterial({color: '#fcf5e9', roughness: .83, metalness: 0}),
    new THREE.MeshStandardMaterial({color: '#ef942e', roughness: .76, metalness: 0}),
  ], []);
  useEffect(() => () => {geometry.dispose(); wallGeometry.dispose(); ivory.dispose(); orange.dispose();}, [geometry, wallGeometry, ivory, orange]);

  const lastSequence = useRef(0);
  const shake = useRef({elapsed: 1, popped: true});
  useEffect(() => {
    if (sequence === lastSequence.current) return;
    lastSequence.current = sequence;
    if (!sequence) return;
    shake.current = {elapsed: 0, popped: false};
    balls.current.forEach((body, i) => {
      if (!body) return;
      const angle = (i + sequence * 3) * 2.39996;
      const mass = body.mass();
      body.applyImpulse({x: Math.cos(angle) * mass * 1.6, y: mass * 1.2, z: Math.sin(angle) * mass * 1.6}, true);
      body.applyTorqueImpulse({x: Math.sin(angle) * mass * .12, y: 0, z: Math.cos(angle) * mass * .12}, true);
    });
  }, [sequence]);

  useBeforePhysicsStep(() => {
    const state = shake.current;
    if (state.elapsed < 1.5) {
      state.elapsed += PHYSICS_STEP;
      bowl.current?.setNextKinematicTranslation(shakeOffset(state.elapsed));
      if (!state.popped && state.elapsed >= .28) {
        state.popped = true;
        let highest: RapierRigidBody | null = null;
        for (const body of balls.current) {
          if (body && (!highest || body.translation().y > highest.translation().y)) highest = body;
        }
        if (highest) {
          const p = highest.translation();
          // The winning ball is a visual choice only. An upward impulse
          // carries it above the rim, then gravity and contacts take over.
          highest.setLinvel({x: -p.x * .62, y: 0, z: -p.z * .62}, true);
          highest.applyImpulse({x: 0, y: highest.mass() * 5.8, z: 0}, true);
        }
      }
    }
    // Recover a ball that lands outside the bowl. The physics never decides
    // or delays the actual creative brief. Never let lost bodies accumulate.
    for (const body of balls.current) {
      if (!body) continue;
      const p = body.translation();
      if ((Math.hypot(p.x, p.z) > 1.92 && p.y < .75) || p.y < -.5 || Math.hypot(p.x, p.z) > 4) {
        body.setTranslation({x: 0, y: 2.35, z: 0}, true);
        body.setLinvel({x: 0, y: 0, z: 0}, true);
        body.setAngvel({x: 0, y: 0, z: 0}, true);
      }
    }
  });

  return <>
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[5, .08, 5]} position={[0, -.08, 0]} friction={.55} restitution={.22} />
    </RigidBody>
    <RigidBody ref={bowl} type="kinematicPosition" colliders={false}>
      <TrimeshCollider args={wallCollider} friction={.42} restitution={.4} />
      <CylinderCollider args={[.07, .78]} position={[0, .13, 0]} friction={.48} restitution={.35} />
      <mesh geometry={wallGeometry} renderOrder={3}>
        <meshPhysicalMaterial color="#f4dfc4" roughness={.13} metalness={.06} clearcoat={1} clearcoatRoughness={.14} transparent opacity={.22} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.98, 0]} rotation={[Math.PI/2, 0, 0]} renderOrder={4}>
        <torusGeometry args={[1.66, .044, 10, quality.glassSegments]} />
        <meshPhysicalMaterial color="#f8eddb" roughness={.16} metalness={.12} clearcoat={1} transparent opacity={.75} depthWrite={false} />
      </mesh>
      <mesh position={[0, .16, 0]} rotation={[Math.PI/2, 0, 0]} renderOrder={4}>
        <torusGeometry args={[.73, .045, 8, quality.glassSegments]} />
        <meshPhysicalMaterial color="#e7c8a0" roughness={.19} clearcoat={1} transparent opacity={.6} depthWrite={false} />
      </mesh>
    </RigidBody>
    {positions.map((position, i) => <RigidBody key={i} ref={body => {balls.current[i] = body;}}
      position={position} colliders={false} linearDamping={.32} angularDamping={.42} canSleep>
      <BallCollider args={[BALL_RADIUS]} restitution={.46} friction={.5} />
      <mesh geometry={geometry} material={i % 3 === 0 ? orange : ivory} />
    </RigidBody>)}
  </>;
}

export default function PhysicsBowlScene({quality, active, sequence, onReady, onFailure}: SceneProps) {
  return <Canvas orthographic dpr={quality.dpr} frameloop={active ? 'always' : 'never'}
    camera={{position: [4.4, 3.25, 6.8], near: .1, far: 50, zoom: 85}}
    gl={{alpha: true, antialias: quality.dpr > 1, powerPreference: 'low-power'}}
    fallback={null}>
    <CameraRig />
    <hemisphereLight args={['#fff6eb', '#b19778', 1.5]} />
    <directionalLight position={[-3, 6, 4]} intensity={2.8} color="#fff4dd" />
    <directionalLight position={[4, 5, -3]} intensity={1.5} color="#ffda9f" />
    <GroundShadow />
    <Suspense fallback={null}>
      <Physics gravity={[0, -9.81, 0]} timeStep={PHYSICS_STEP} paused={!active}>
        <BowlWorld quality={quality} sequence={sequence} />
        <SceneReady onReady={onReady} onFailure={onFailure} />
      </Physics>
    </Suspense>
  </Canvas>;
}
