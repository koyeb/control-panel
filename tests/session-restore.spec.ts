import { expect, test } from '@playwright/test';

test('the first dashboard request uses the restored WorkOS session', async ({ page, baseURL }) => {
  const authHost = 'auth.example.test';
  const apiBaseUrl = 'https://api.example.test';
  const claims = Buffer.from(JSON.stringify({ iat: 100, exp: 400 })).toString('base64url');
  const accessToken = `e30.${claims}.fixture`;

  await page.addInitScript(
    ({ appOrigin, authHost, apiBaseUrl }) => {
      if (location.origin !== appOrigin) return;

      localStorage.setItem(
        'config',
        JSON.stringify({
          environment: 'staging',
          workOsClientId: 'fixture',
          workOsApiHost: authHost,
          apiBaseUrl,
        }),
      );
      localStorage.setItem('workos:refresh-token', 'fixture');
    },
    { appOrigin: new URL(baseURL!).origin, authHost, apiBaseUrl },
  );

  await page.route(`https://${authHost}/**`, (route) => {
    if (new URL(route.request().url()).pathname !== '/user_management/authenticate') {
      return route.fulfill({ contentType: 'text/plain', body: 'Sign in' });
    }

    return route.fulfill({
      json: { user: { id: 'user' }, access_token: accessToken, refresh_token: 'fixture' },
    });
  });
  await page.route(`${apiBaseUrl}/**`, (route) => route.fulfill({ status: 404, json: {} }));

  // A stale token getter sends the user back to WorkOS before the profile request is even made.
  const firstRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      (url.origin === apiBaseUrl && url.pathname === '/v1/account/profile') ||
      (url.hostname === authHost && url.pathname === '/user_management/authorize')
    );
  });
  await page.goto('/');
  const request = await firstRequest;
  expect(request.url()).toBe(`${apiBaseUrl}/v1/account/profile`);
  expect(await request.headerValue('authorization')).toBe(`Bearer ${accessToken}`);
});
