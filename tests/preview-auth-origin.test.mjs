import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from '../src/instrumentation.js';
import { createRequire } from 'node:module';

test('Vercel preview initializes NextAuth against this deployment even with empty URL', () => {
  const previous = process.env;
  try {
    process.env = { ...previous, NEXT_RUNTIME: 'nodejs', VERCEL_ENV: 'preview', VERCEL_URL: 'dk-preview.vercel.app', NEXTAUTH_URL: '', NEXTAUTH_URL_INTERNAL: '' };
    register();
    assert.equal(process.env.NEXTAUTH_URL, 'https://dk-preview.vercel.app');
    assert.equal(process.env.NEXTAUTH_URL_INTERNAL, process.env.NEXTAUTH_URL);
    createRequire(import.meta.url)('next-auth/react');
    for (const [env, host] of [['production', 'dk.vercel.app'], ['preview', 'dk.vercel.app.evil.test'], ['preview', '']]) {
      Object.assign(process.env, { VERCEL_ENV: env, VERCEL_URL: host, NEXTAUTH_URL: 'original', NEXTAUTH_URL_INTERNAL: 'internal' });
      register();
      assert.equal(process.env.NEXTAUTH_URL, 'original');
      assert.equal(process.env.NEXTAUTH_URL_INTERNAL, 'internal');
    }
  } finally {
    process.env = previous;
  }
});
