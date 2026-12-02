import assert from 'node:assert/strict';
import test from 'node:test';
import { analyticsLandingCampaign } from '../src/lib/analyticsPolicy.js';

test('landing campaign attribution survives URL redaction without forwarding arbitrary queries', async () => {
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-TEST123';
  globalThis.window = {
    location: new URL('https://dubaikharid.shop/buy-from-dubai?utm_source=chatgpt.com&utm_medium=ai-assistant&utm_campaign=buying-guide&utm_id=seo-v1&q=PRIVATE&phone=PRIVATE#PRIVATE'),
    navigator: {}, document: { referrer: 'https://chatgpt.com/c/PRIVATE' }, dataLayer: [],
  };
  const analytics = await import('../src/lib/analytics.js');
  assert.equal(analytics.initializePublicAnalytics('G-TEST123'), true);
  const config = Array.from(window.dataLayer.at(-1));
  assert.equal(config[0], 'config');
  assert.deepEqual(config[2], {
    send_page_view: false, page_location: 'https://dubaikharid.shop/buy-from-dubai',
    page_title: 'DubaiKharid | public', page_referrer: 'https://chatgpt.com',
    campaign_source: 'chatgpt.com', campaign_medium: 'ai-assistant',
    campaign_name: 'buying-guide', campaign_id: 'seo-v1',
  });
  analytics.trackEvent('page_view');
  assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE|utm_|phone/);
  assert.equal(Array.from(window.dataLayer.at(-1))[2].campaign_source, undefined);
  // Internal navigation must not reconfigure the session's landing attribution.
  window.location = new URL('https://dubaikharid.shop/stock-laptops?utm_source=internal');
  analytics.initializePublicAnalytics('G-TEST123');
  assert.equal(window.dataLayer.filter(x => x[0] === 'config').length, 1);
  delete globalThis.window;
});

test('campaign identifiers reject duplicate, oversized, personal and free-text values', () => {
  for (const value of ['owner@example.com', '+971527556964', '۰۹۱۲۳۴۵۶۷۸۹', '971-52-755-6964', 'https://example.com', 'private customer notes', 'x'.repeat(81)]) {
    assert.deepEqual(analyticsLandingCampaign(new URL('https://dubaikharid.shop/?utm_source=' + encodeURIComponent(value))), {});
  }
  assert.deepEqual(analyticsLandingCampaign(new URL('https://dubaikharid.shop/?utm_source=one&utm_source=two&utm_term=PRIVATE&utm_content=PRIVATE&gclid=PRIVATE')), {});
  assert.deepEqual(analyticsLandingCampaign(new URL('https://dubaikharid.shop/?utm_campaign=راهنمای-خرید')), { campaign_name: 'راهنمای-خرید' });
  assert.deepEqual(analyticsLandingCampaign({}), {});
});

test('campaign-tagged Admin, Preview and automated visits never initialize GA', async () => {
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-TEST123';
  const analytics = await import('../src/lib/analytics.js?excluded-campaigns');
  for (const [url, automated] of [
    ['https://dubaikharid.shop/admin?utm_source=chatgpt.com',false],
    ['https://audit-preview.vercel.app/?utm_source=chatgpt.com',false],
    ['https://dubaikharid.shop/?utm_source=chatgpt.com',true],
  ]) {
    globalThis.window = { location: new URL(url), navigator: { webdriver: automated }, dataLayer: [] };
    assert.equal(analytics.initializePublicAnalytics('G-TEST123'), false);
    assert.equal(window.dataLayer.length, 0);
  }
  delete globalThis.window;
});
