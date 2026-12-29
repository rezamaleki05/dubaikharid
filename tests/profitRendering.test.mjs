import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useProfit } from '../src/components/pricing/useProfit.js';

test('profit monitor and editors render before a record or quote exists', () => {
  function Probe({ id }) {
    const result = useProfit(id);
    assert.equal(result, null);
    return 'pending';
  }
  for (const id of [undefined, null, '', 'qa-device']) {
    assert.equal(renderToString(createElement(Probe, { id })), 'pending');
  }
});
