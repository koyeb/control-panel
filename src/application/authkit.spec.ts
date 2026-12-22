import { describe, expect, it } from 'vitest';

import { getSameOriginUrl } from './authkit';

describe('getSameOriginUrl', () => {
  it.each([
    ['/services?status=healthy#top', '/services?status=healthy#top'],
    [`${window.location.origin}/settings`, '/settings'],
  ])('keeps the destination %s inside the app', (next, path) => {
    expect(getSameOriginUrl(next)).toEqual(`${window.location.origin}${path}`);
  });

  it.each([`${window.location.origin}//evil.example/`, '/.//evil.example/'])(
    'does not turn %s into a protocol-relative URL',
    (next) => {
      expect(new URL(getSameOriginUrl(next), window.location.href).origin).toEqual(window.location.origin);
    },
  );

  it.each([
    undefined,
    'javascript:alert(document.domain)',
    'data:text/html,<script>alert(1)</script>',
    'https://evil.example/',
    '//evil.example/path',
    '/\\evil.example',
    'http://[invalid',
  ])('falls back to the root for %s', (next) => {
    expect(getSameOriginUrl(next)).toEqual('/');
  });
});
