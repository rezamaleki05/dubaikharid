import test from 'node:test';
import assert from 'node:assert/strict';
import {
  contribution,
  assess,
  forecast,
  sellingChanged,
  targetFor,
  validateTarget,
} from '../src/lib/profitProtection.js';
const calculate = (patch) =>
  contribution({
    purchase: 53000000,
    shipping: 0,
    extras: 0,
    feePercent: 0,
    original: 60000000,
    sale: 60000000,
    ...patch,
  });
for (const [name, patch, expected, blocked] of [
  ['positive', {}, 'HEALTHY', false],
  ['loss', { sale: 48000000 }, 'LOSS', true],
  ['even', { sale: 53000000 }, 'EVEN', false],
  ['unknown', { purchase: null }, 'UNKNOWN', true],
  ['no implicit freight', { shipping: null }, 'UNKNOWN', true],
  ['margin warning', { target: { margin: 15 } }, 'LOW', false],
  ['mandatory margin', { target: { margin: 15, mode: 'BLOCK' } }, 'LOW', true],
  ['fixed minimum', { target: { fixed: 7000001, mode: 'BLOCK' } }, 'LOW', true],
  [
    'even under minimum',
    { sale: 53000000, target: { fixed: 1, mode: 'BLOCK' } },
    'EVEN',
    true,
  ],
  ['freight increase', { shipping: 7000001 }, 'LOSS', true],
  ['fees', { feePercent: '12.01' }, 'LOSS', true],
])
  test(name, () => {
    const r = calculate(patch);
    assert.equal(r.state, expected);
    assert.equal(r.blocked, blocked);
  });
test('floor basis points and separate markup', () => {
  const r = calculate();
  assert.equal(r.maxPercent, '1166');
  assert.equal(r.safe, '7000000');
  assert.equal(r.markup, '1320');
  assert.equal(r.margin, '1166');
});
test('minimum with variable fee and fractional boundary is minimal', () => {
  for (const feePercent of ['0.01', '2.75', '14.23'])
    for (const purchase of [1, 547, 99999]) {
      const q = (sale) =>
          calculate({
            purchase,
            sale,
            feePercent,
            target: { mode: 'BLOCK', margin: '13.25', fixed: '8' },
          }),
        r = q(1000);
      assert.equal(q(r.suggested).blocked, false);
      assert.equal(q(+r.suggested - 1).blocked, true);
      assert.equal(q(r.floor).state, 'EVEN');
    }
});
const ctx = {
  settings: {
    aedRate: 55790,
    commissionPercent: 25,
    shippingPerKgAed: 40,
    minWeightClass: 1,
    roundingMethod: 'ceil',
  },
  costs: {},
};
const laptop = {
  priceToman: '65000000',
  purchasePriceAed: '1500',
  extraCostsAed: 0,
  discountPolicy: { version: 1, mode: 'EXACT', exactPrice: '55000000' },
};
test('real laptop loss 28,685,000', () => {
  const r = assess(laptop, null, ctx);
  assert.equal(r.profit, '-28685000');
  assert.equal(r.floor, '83685000');
  assert.equal(r.blocked, true);
  assert.equal(r.safe, null);
});
test('per-device cost and rate changes', () => {
  for (const [cost, state] of [
    [40000000, 'HEALTHY'],
    [52000000, 'LOSS'],
  ])
    assert.equal(
      assess(
        { priceToman: 48000000, purchasePriceAed: cost, extraCostsAed: 0 },
        null,
        { settings: { aedRate: 1 } },
      ).state,
      state,
    );
  assert.equal(
    assess(laptop, null, { settings: { aedRate: 30000 } }).blocked,
    false,
  );
});
const local = {
  id: 'p',
  categoryId: 'c',
  supplyMode: 'IRAN_STOCK',
  priceToman: 60000000,
  discountPolicy: { version: 1, mode: 'PERCENT', percent: '20' },
};
const cost = {
  currency: 'TOMAN',
  purchase: 53000000,
  shipping: 0,
  extras: 0,
  feePercent: 0,
};
ctx.costs = { a: cost, b: { ...cost, purchase: 40000000 } };
test('inherited offer cannot conceal individual loss', () => {
  assert.equal(assess(local, { id: 'a' }, ctx).profit, '-5000000');
  assert.equal(assess(local, { id: 'b' }, ctx).profit, '8000000');
  assert.equal(
    assess(
      local,
      { id: 'a', discountPolicy: { version: 1, mode: 'NORMAL' } },
      ctx,
    ).blocked,
    false,
  );
});
test('independent spare part and accessory prices', () =>
  assert.equal(
    assess(
      { ...local, priceToman: null, discountPolicy: null },
      { id: 'b', priceTomanOverride: '46000000' },
      ctx,
    ).profit,
    '6000000',
  ));
test('schedule start and exclusive expiry', () => {
  const start = new Date('2030-01-01T00:00:00Z'),
    end = new Date(+start + 1000),
    p = {
      ...local,
      discountPolicy: {
        ...local.discountPolicy,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
      },
    },
    v = { id: 'a' };
  assert.equal(forecast(p, v, ctx, new Date(+start - 1)).blocked, true);
  assert.equal(assess(p, v, ctx, start).blocked, true);
  assert.equal(assess(p, v, ctx, end).blocked, false);
});
test('exact supplier quote separate from retailer percent; expiry and changed weight', () => {
  const p = {
      supplyMode: 'EXTERNAL_DUBAI',
      priceAed: 499,
      weight: 1,
      discountPolicy: { version: 1, mode: 'EXACT', exactPrice: '99' },
    },
    v = { id: 'a' },
    c = {
      ...ctx,
      costs: {
        a: {
          ...cost,
          currency: 'AED',
          purchase: '99.00',
          until: '2030-01-02T00:00:00Z',
          weight: '1',
        },
      },
    };
  const at = new Date('2030-01-01');
  assert.equal(assess(p, v, c, at).purchase, String(99 * 55790));
  assert.equal(assess({ ...p, weight: 2 }, v, c, at).blocked, true);
  assert.equal(assess(p, v, c, new Date('2030-01-02')).blocked, true);
});
test('target precedence and invalid targets', () => {
  const rules = {
    global: { margin: 1 },
    'category:c': { margin: 2 },
    'product:p': { margin: 3 },
  };
  assert.equal(targetFor(rules, local).margin, 3);
  assert.equal(targetFor(rules, { categoryId: 'c' }).margin, 2);
  assert.equal(targetFor(rules, {}).margin, 1);
  assert.throws(() => validateTarget({ margin: 100 }));
});
test('legacy description and cost corrections are not selling changes', () => {
  assert.equal(
    sellingChanged(laptop, {
      ...laptop,
      description: 'new',
      purchasePriceAed: 3000,
    }),
    false,
  );
  assert.equal(
    sellingChanged(laptop, { ...laptop, priceToman: 90000000 }),
    true,
  );
});
test('reduced allocated revenue cannot cross cost', () =>
  assert.equal(
    assess(local, { id: 'b' }, ctx, new Date(), 39999999).blocked,
    true,
  ));
test('negative profit cannot be permitted by a warning rule', () => {
  assert.equal(
    calculate({ sale: 1, target: { margin: 0, mode: 'WARN' } }).blocked,
    true,
  );
});
test('mandatory margin lowers the safe discount ceiling', () => {
  const r = calculate({ target: { margin: 10, mode: 'BLOCK' } });
  assert.equal(r.suggested, '58888889');
  assert.equal(r.maxPercent, '185');
  assert.equal(
    calculate({ sale: 58888888, target: { margin: 10, mode: 'BLOCK' } })
      .blocked,
    true,
  );
});
test('invalid acquisition or fee cannot silently produce a positive result', () => {
  for (const x of [
    { shipping: '' },
    { extras: undefined },
    { feePercent: 100 },
    { purchase: 0 },
    { purchase: '-5' },
  ]) {
    const r = calculate(x);
    assert.equal(r.state, 'UNKNOWN');
    assert.equal(r.profit, undefined);
  }
});
test('expired supplier evidence makes scheduled future offer unsafe', () => {
  const product = {
    supplyMode: 'EXTERNAL_DUBAI',
    priceAed: '499',
    weight: 1,
    discountPolicy: {
      version: 1,
      mode: 'EXACT',
      exactPrice: '99',
      startsAt: '2030-01-05T00:00:00Z',
    },
  };
  const context = {
    ...ctx,
    costs: {
      a: {
        ...cost,
        currency: 'AED',
        purchase: '99',
        until: '2030-01-04T00:00:00Z',
        weight: '1',
      },
    },
  };
  assert.equal(
    forecast(product, { id: 'a' }, context, new Date('2030-01-01')).blocked,
    true,
  );
});
test('exact supplier cost remains independent from additional customer reduction', () => {
  const product = {
    supplyMode: 'EXTERNAL_DUBAI',
    priceAed: '499',
    weight: 1,
    discountPolicy: { version: 1, mode: 'EXACT', exactPrice: '50' },
  };
  const context = {
    ...ctx,
    settings: { ...ctx.settings, shippingPerKgAed: 0 },
    costs: {
      a: {
        ...cost,
        currency: 'AED',
        purchase: '99',
        until: '2030-01-04T00:00:00Z',
        weight: '1',
      },
    },
  };
  const r = assess(product, { id: 'a' }, context, new Date('2030-01-01'));
  assert.equal(r.state, 'LOSS');
  assert.equal(r.purchase, String(99 * 55790));
});
