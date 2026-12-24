import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleStageFraction,curtainProgress,FOUNDER_REVEAL_MS,FOUNDER_REVEAL_DELAY_MS} from '../src/motion/founder-reveal.ts';
test('stage stays below the trigger as only its top edge enters the desktop viewport',()=>{
  assert(visibleStageFraction(713,850,805,95)<.15);
});
test('large desktop stage can reach the 80 percent viewport trigger despite its height',()=>{
  assert(visibleStageFraction(180,850,805,95)>=.8);
});
test('mobile trigger requires most of the shorter stage on screen',()=>{
  assert(visibleStageFraction(570,280,667,130)<.8);
  assert.equal(visibleStageFraction(250,280,667,130),1);
});
test('occluding sticky bars and offscreen stages are excluded',()=>{
  assert.equal(visibleStageFraction(10,80,667,130),0);
  assert.equal(visibleStageFraction(800,300,667,130),0);
});
test('curtains have a delay and need a full 2700ms opening duration',()=>{
  assert.equal(curtainProgress(0),0);
  assert.equal(curtainProgress(FOUNDER_REVEAL_DELAY_MS),0);
  assert.equal(curtainProgress(FOUNDER_REVEAL_DELAY_MS+FOUNDER_REVEAL_MS/2),.5);
  assert(curtainProgress(1000)<.2);
  assert.equal(curtainProgress(FOUNDER_REVEAL_DELAY_MS+FOUNDER_REVEAL_MS),1);
});
test('progress stays in bounds and never runs backwards',()=>{
  let previous=0;
  for(let t=-100;t<=3500;t+=50){const current=curtainProgress(t);assert(current>=previous&&current<=1);previous=current;}
});
