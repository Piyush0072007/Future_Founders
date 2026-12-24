import test from 'node:test';
import assert from 'node:assert/strict';
import {createBriefDraw} from '../src/interactions/briefs.ts';
import {event} from '../src/config/event.ts';
test('all ten briefs are drawn in each round, including the original example',()=>{
  const draw=createBriefDraw(event.briefs.length,0,()=>0.25);
  const first=Array.from({length:10},draw);
  const second=Array.from({length:10},draw);
  assert.equal(new Set(first).size,10);
  assert.equal(new Set(second).size,10);
  assert(first.includes(event.briefs.indexOf('Coke launches a lipstick.')));
  assert.notEqual(first[0],0);
  assert.notEqual(first.at(-1),second[0]);
});
test('randomizer rejects invalid counts',()=>assert.throws(()=>createBriefDraw(1)));
