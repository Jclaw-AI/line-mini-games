import { afterEach, describe, expect, it, vi } from 'vitest';
import { profileFromAccessToken } from '../line.ts';

function lineApi(token: Record<string, unknown>, profile: Record<string, unknown>) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    String(url).includes('/oauth2/v2.1/verify') ? Response.json(token) : Response.json(profile)));
}
afterEach(() => vi.unstubAllGlobals());

describe('profile from the access token', () => {
  it('reads the name and picture of the same LINE user on this channel', async () => {
    lineApi({ client_id: '1234567890', expires_in: 3600 }, { userId: 'U1', displayName: ' Aki ', pictureUrl: 'https://profile.line-scdn.net/a' });
    expect(await profileFromAccessToken('at', '1234567890', 'U1')).toEqual({ name: 'Aki', picture: 'https://profile.line-scdn.net/a' });
  });
  it('refuses a token from another channel', async () => {
    lineApi({ client_id: '999', expires_in: 3600 }, { userId: 'U1', displayName: 'Aki' });
    expect(await profileFromAccessToken('at', '1234567890', 'U1')).toBeNull();
  });
  it('refuses a profile of a different user', async () => {
    lineApi({ client_id: '1234567890', expires_in: 3600 }, { userId: 'U2', displayName: 'Mallory' });
    expect(await profileFromAccessToken('at', '1234567890', 'U1')).toBeNull();
  });
  it('needs a token', async () => {
    expect(await profileFromAccessToken(undefined, '1234567890', 'U1')).toBeNull();
  });
});
