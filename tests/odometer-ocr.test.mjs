import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOdometer} from '../odometer-ocr.mjs';
test('uses odometer rather than the trip reading, and accepts normal grouping',()=>{
  assert.deepEqual(parseOdometer('ODO 142 580 km\nTRIP A 221.8 km',142000),
    {candidates:[142580],miles:false,below:false,autoFill:true});
  assert.deepEqual(parseOdometer('142,580 km').candidates,[142580]);
  assert.deepEqual(parseOdometer('ODO 142.580 km TRIP 035.6').candidates,[142580]);
  assert.deepEqual(parseOdometer('ODO\n42 km').candidates,[42]);
});
test('does not silently treat miles, a lower odometer, or decimals as valid km',()=>{
  assert.equal(parseOdometer('ODO 142580 mi').miles,true);
  assert.deepEqual(parseOdometer('ODO 142578',142580).candidates,[]);
  assert.equal(parseOdometer('ODO 142578',142580).below,true);
  assert.deepEqual(parseOdometer('141.8\n143,22\n50 km/h\n12:35').candidates,[]);
});
test('two plausible numbers require a choice; repetition alone does not create ambiguity',()=>{
  assert.equal(parseOdometer('142580 km\n142680 km',142000).autoFill,false);
  assert.deepEqual(parseOdometer('142580 km\n142680 km',142000).candidates,[142580,142680]);
  assert.equal(parseOdometer('ODO 142580\n142580 KM',142000).autoFill,true);
});
