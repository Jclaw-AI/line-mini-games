/** Identity from a LINE ID token, checked by LINE's own verify endpoint. */
/** `named`: the token carried the player's LINE name (they consented to share their profile). */
export interface LineProfile { sub: string; name: string; picture: string | null; named: boolean }

export async function verifyLine(idToken: unknown, channelId: string): Promise<LineProfile | null> {
  if (typeof idToken !== 'string' || idToken.length > 4096 || !channelId) return null;
  try {
    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: idToken, client_id: channelId }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const body = await res.json() as Record<string, unknown>;
    if (typeof body.sub !== 'string') return null;
    const named = typeof body.name === 'string' && !!body.name.trim();
    return {
      sub: body.sub, named,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 20) : 'LINE',
      picture: typeof body.picture === 'string' && body.picture.startsWith('https://') ? body.picture : null,
    };
  } catch {
    return null;
  }
}

/**
 * The player's LINE name and picture from an access token, for when the ID token has none: an ID
 * token issued before the player consented to share their profile stays nameless until LINE issues
 * a new one, but the access token can read the profile as soon as they consent. The token must be
 * this channel's, and the profile must be the same LINE user the ID token named.
 */
export async function profileFromAccessToken(accessToken: unknown, channelId: string, sub: string): Promise<{ name: string; picture: string | null } | null> {
  if (typeof accessToken !== 'string' || !accessToken || accessToken.length > 4096 || !channelId) return null;
  try {
    const check = await fetch(`https://api.line.me/oauth2/v2.1/verify?access_token=${encodeURIComponent(accessToken)}`, { signal: AbortSignal.timeout(8000) });
    if (!check.ok) return null;
    const token = await check.json() as Record<string, unknown>;
    if (String(token.client_id) !== channelId || !(Number(token.expires_in) > 0)) return null;
    const res = await fetch('https://api.line.me/v2/profile', { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = await res.json() as Record<string, unknown>;
    if (body.userId !== sub || typeof body.displayName !== 'string' || !body.displayName.trim()) return null;
    return {
      name: body.displayName.trim().slice(0, 20),
      picture: typeof body.pictureUrl === 'string' && body.pictureUrl.startsWith('https://') ? body.pictureUrl : null,
    };
  } catch {
    return null;
  }
}
