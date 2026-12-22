import { beforeEach, describe, expect, it, vi } from 'vitest';

import { assert } from 'src/utils/assert';

import { api } from './api';
import { ApiError } from './api-error';

describe('api', () => {
  const fetch = vi.fn<typeof window.fetch>(async () => {
    return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
  });

  beforeEach(() => {
    fetch.mockClear();
    window.fetch = fetch;
  });

  it('keeps a path parameter inside its path segment', async () => {
    await api('post /v1/organization_confirmations/{id}', {
      path: { id: '../account/organization_invitations/invitationId/accept' },
    });

    const [url] = fetch.mock.lastCall ?? [];
    assert(url instanceof URL);

    expect(url.pathname).toEqual(
      // cspell:disable-next-line
      '/v1/organization_confirmations/..%2Faccount%2Forganization_invitations%2FinvitationId%2Faccept',
    );
  });

  it.each(['.', '..'])('rejects the dot segment %s as an invalid path parameter', async (id) => {
    await expect(api('post /v1/organization_confirmations/{id}', { path: { id } })).rejects.toSatisfy(
      (error) => ApiError.is(error, 400),
    );

    expect(fetch).not.toHaveBeenCalled();
  });
});
