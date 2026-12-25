import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {BALL_RADIUS,BOWL_PROFILE,PHYSICS_STEP,chooseBowlQuality,startingBallPositions,shakeOffset} from '../src/components/physics/bowl-model.ts';
import {BOWL_SHAKE_EVENT,requestPhysicsShake} from '../src/interactions/bowl-bridge.ts';

test('quality: 20 desktop, 10 mobile, 18/8 low power, DPR capped at 1.5',()=>{
  assert.deepEqual([chooseBowlQuality(false,false,3).ballCount,chooseBowlQuality(true,false,3).ballCount,chooseBowlQuality(false,true,3).ballCount,chooseBowlQuality(true,true,3).ballCount],[20,10,18,8]);
  assert.equal(chooseBowlQuality(false,false,3).dpr,1.5);
  assert.equal(chooseBowlQuality(true,true,3).dpr,1);
});
test('initial body positions are separated and finite',()=>{
  for(const count of [8,10,18,20,24]){
    const p=startingBallPositions(count);
    assert.equal(p.length,count);
    for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
      const a=p[i],b=p[j];
      assert(Math.hypot(...a.map((n,k)=>n-b[k]))>=BALL_RADIUS*2-1e-9);
    }
  }
});
test('shake has finite motion and returns to rest',()=>{
  assert.deepEqual(shakeOffset(0),{x:0,y:0,z:0});
  assert(Math.abs(shakeOffset(.14).x)>0);
  assert.deepEqual(shakeOffset(1),{x:0,y:0,z:0});
});
test('optional physics only accepts a draw if it acknowledges the event',()=>{
  const target=new EventTarget();
  assert.equal(requestPhysicsShake(target),false);
  target.addEventListener(BOWL_SHAKE_EVENT,e=>e.preventDefault());
  assert.equal(requestPhysicsShake(target),true);
});
test('actual Rapier world: gravity, bowl wall contacts, separation, restitution and pop above rim',async()=>{
  await RAPIER.init();
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  world.timestep=PHYSICS_STEP;
  const geometry=new THREE.LatheGeometry(BOWL_PROFILE.map(([r,y])=>new THREE.Vector2(r,y)),36);
  try{
    const fixed=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(geometry.attributes.position.array),new Uint32Array(geometry.index.array)).setFriction(.42).setRestitution(.4),fixed);
    world.createCollider(RAPIER.ColliderDesc.cylinder(.07,.78).setTranslation(0,.13,0).setFriction(.48).setRestitution(.35),fixed);
    const bodies=startingBallPositions(20).map(([x,y,z])=>{
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y,z).setLinearDamping(.32).setAngularDamping(.42));
      world.createCollider(RAPIER.ColliderDesc.ball(BALL_RADIUS).setRestitution(.46).setFriction(.5),b);
      return b;
    });
    const initial=bodies[14].translation().y;
    for(let i=0;i<240;i++)world.step();
    assert(bodies[14].translation().y<initial,'gravity should move the initial high ball');
    assert(bodies.every(b=>{const p=b.translation();return p.y>=.22&&Math.hypot(p.x,p.z)<1.75;}),'balls contained after 4 sec');
    let nearest=Infinity;
    for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
      const a=bodies[i].translation(),b=bodies[j].translation();
      nearest=Math.min(nearest,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));
    }
    assert(nearest>BALL_RADIUS*1.7,'no significant overlap');
    const selected=bodies.reduce((a,b)=>a.translation().y>b.translation().y?a:b);
    const p=selected.translation();
    selected.setLinvel({x:-p.x*.62,y:0,z:-p.z*.62},true);
    selected.applyImpulse({x:0,y:selected.mass()*5.8,z:0},true);
    let maxY=0;
    for(let i=0;i<62;i++){world.step();maxY=Math.max(maxY,selected.translation().y)}
    assert(maxY>1.98+BALL_RADIUS,'drawn ball should clear glass rim: '+maxY);
    console.log('Rapier simulation: 20 balls contained; min separation '+nearest.toFixed(3)+'; pop max-y '+maxY.toFixed(3));
  }finally{geometry.dispose();world.free();}
});
