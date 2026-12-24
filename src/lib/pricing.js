import { decimalFraction, roundFraction } from './discountPricing.js';

export function roundBillableWeight(weight, minimumWeight, method = 'ceil') {
  const numericWeight = Number(weight);
  const numericMinimum = Number(minimumWeight);
  if (!Number.isFinite(numericWeight) || numericWeight < 0) throw new TypeError('Weight must be a non-negative finite number.');
  if (!Number.isFinite(numericMinimum) || numericMinimum <= 0) throw new TypeError('Minimum weight must be a positive finite number.');
  const rounder = method === 'floor' ? Math.floor : method === 'round' ? Math.round : Math.ceil;
  return Math.max(numericMinimum, rounder(numericWeight));
}

export function calculateProductPricing({ priceAed, weight }, settings) {
  const price = Number(priceAed);
  const rate = Number(settings?.aedRate);
  const commissionPercent = Number(settings?.commissionPercent);
  const shippingPerKgAed = Number(settings?.shippingPerKgAed);
  const minimumWeight = Number(settings?.minWeightClass);
  if (![price, rate, commissionPercent, shippingPerKgAed, minimumWeight].every(Number.isFinite)) {
    throw new TypeError('Pricing settings are not configured.');
  }
  if (price < 0 || rate <= 0 || commissionPercent < 0 || shippingPerKgAed < 0 || minimumWeight <= 0) {
    throw new RangeError('Pricing values are outside the allowed range.');
  }
  const billableWeight = roundBillableWeight(Number(weight) || minimumWeight, minimumWeight, settings.roundingMethod);
  const f = value => decimalFraction(typeof value === 'number' ? value.toFixed(10).replace(/\.?0+$/, '') || '0' : value);
  const p = f(priceAed), c = f(settings.commissionPercent), w = f(billableWeight), sh = f(settings.shippingPerKgAed), r = f(settings.aedRate);
  const commissionNumerator = p.n * c.n, commissionDenominator = p.d * c.d * 100n;
  const shippingNumerator = w.n * sh.n, shippingDenominator = w.d * sh.d;
  const totalDenominator = p.d * commissionDenominator * shippingDenominator;
  const totalNumerator = p.n * commissionDenominator * shippingDenominator + commissionNumerator * p.d * shippingDenominator + shippingNumerator * p.d * commissionDenominator;
  const final = roundFraction(totalNumerator * r.n, totalDenominator * r.d);
  if (final > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Price exceeds supported payment precision.');
  const commissionAed = Number(commissionNumerator) / Number(commissionDenominator);
  const shippingAed = Number(shippingNumerator) / Number(shippingDenominator);
  return {
    priceAed: price,
    billableWeight,
    commissionAed,
    shippingAed,
    totalAed: price + commissionAed + shippingAed,
    totalToman: Number(final),
    exchangeRate: rate,
    commissionPercent,
    shippingPerKgAed,
  };
}

export function resolvePurchaseRequestPricing({ priceAed, weight, finalToman }, settings) {
  const confirmedPriceAed = Number(priceAed);
  const confirmedWeight = Number(weight);
  if (!Number.isFinite(confirmedPriceAed) || confirmedPriceAed < 0) {
    throw new TypeError('Confirmed AED price must be a non-negative finite number.');
  }
  if (!Number.isFinite(confirmedWeight) || confirmedWeight < 0 || confirmedWeight > 10000) {
    throw new TypeError('Confirmed weight must be between 0 and 10000 kilograms.');
  }

  const quote = calculateProductPricing({ priceAed: confirmedPriceAed, weight: confirmedWeight }, settings);
  const hasFinalOverride = finalToman !== undefined && finalToman !== null && String(finalToman).trim() !== '';
  const manualFinalToman = hasFinalOverride ? Number(finalToman) : null;
  if (hasFinalOverride && (!Number.isFinite(manualFinalToman) || manualFinalToman <= 0)) {
    throw new TypeError('Manual final price must be a positive finite number.');
  }
  if (!hasFinalOverride && quote.totalToman <= 0) {
    throw new RangeError('Calculated final price must be positive.');
  }

  return {
    ...quote,
    priceAed: confirmedPriceAed,
    weight: confirmedWeight,
    calculatedFinalToman: quote.totalToman,
    finalToman: hasFinalOverride ? Math.round(manualFinalToman) : quote.totalToman,
    hasFinalOverride,
  };
}
