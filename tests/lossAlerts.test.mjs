import test from 'node:test';
import assert from 'node:assert/strict';
import { activeRisk, lossSnapshot, notificationsEnabled } from '../src/lib/lossAlertsDomain.js';

const item = { id: 'a', variant: 'v', status: 'active', result: {state:'LOSS'} };
test('hidden and sold are excluded', () => {
  for (const status of ['hidden','SOLD','RESERVED','INACTIVE'])
    assert.equal(activeRisk({...item,status}), null);
});
test('missing cost requires review without a loss alert', () => {
  const row = {...item,result:{state:'UNKNOWN'}};
  assert.equal(activeRisk(row),'UNKNOWN');
  assert.deepEqual(lossSnapshot([row]).added,[]);
});
test('scheduled discounts do not generate premature alerts', () => {
  assert.deepEqual(lossSnapshot([{...item,result:{state:'LOSS',scheduled:true}}]).added,[]);
});
test('each variant and laptop alerts once until recovery', () => {
  const rows = [item,item,{...item,variant:'b'},{...item,status:'AVAILABLE',variant:null}];
  const first = lossSnapshot(rows);
  assert.equal(first.added.length,3);
  assert.equal(lossSnapshot(rows,first.keys).added.length,0);
  const recovered = lossSnapshot([],first.keys);
  assert.equal(lossSnapshot(rows,recovered.keys).added.length,3);
});
test('requires explicit production opt-in', () => {
  assert.equal(notificationsEnabled({VERCEL_ENV:'preview',LOSS_ALERTS_ENABLED:'true'}),false);
  assert.equal(notificationsEnabled({VERCEL_ENV:'production'}),false);
  const enabled = {VERCEL_ENV:'production',LOSS_ALERTS_ENABLED:'true',TELEGRAM_ALLOW_SEND:'true'};
  assert.equal(notificationsEnabled(enabled),true);
  assert.equal(notificationsEnabled({...enabled,TELEGRAM_ALLOW_SEND:'false'}),false);
  assert.equal(notificationsEnabled({...enabled,VERCEL_TARGET_ENV:'preview'}),false);
});

test('an uncertain quote does not re-arm a duplicate alert', () => {
  const first = lossSnapshot([item]);
  const uncertain = lossSnapshot([{...item, result:{state:'UNKNOWN'}}], first.keys);
  assert.deepEqual(uncertain.added, []);
  assert.deepEqual(lossSnapshot([item], uncertain.keys).added, []);
});
