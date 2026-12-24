import test from 'node:test';
import assert from 'node:assert/strict';
import {stageAtMarker} from '../src/motion/stage-state.ts';
test('first stage before marker reaches any card',()=>assert.equal(stageAtMarker([400,600,800],300),0));
test('middle stage at marker',()=>assert.equal(stageAtMarker([-50,300,600],300),1));
test('final stage after crossing marker',()=>assert.equal(stageAtMarker([-200,-20,280],300),2));
test('scroll back restores earlier stage',()=>assert.equal(stageAtMarker([100,400,600],300),0));
