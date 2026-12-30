import type { H3Event } from 'h3';
import { API_KEY_TOKEN_MAX_LENGTH } from '#shared/constants/api-keys';

function readTokenBody(body: unknown): string {
  const data = (body ?? {}) as Record<string, unknown>;

  if (typeof data.token !== 'string' || data.token.trim() === '') {
    throw createError({ statusCode: 400, statusMessage: 'Missing or invalid "token": expected a non-empty string.' });
  }

  const token = data.token.trim();

  if (token.length > API_KEY_TOKEN_MAX_LENGTH) {
    throw createError({
      statusCode: 400,
      statusMessage: `The API key cannot be longer than ${API_KEY_TOKEN_MAX_LENGTH} characters.`,
    });
  }

  return token;
}

/** Tested before saving, so a rejected replacement keeps the current key. */
async function probeApiKey(event: H3Event, token: string): Promise<void> {
  await modularFetch<unknown>(event, { path: '/sites', query: { 'page[size]': '1' }, token });
}

export default defineEventHandler(async (event): Promise<{ saved: true }> => {
  const token = readTokenBody(await readBody(event));

  try {
    await probeApiKey(event, token);
  } catch (e) {
    // Upstream details are dropped because they could echo the candidate key.
    if (e instanceof ModularApiError && e.status === 401) {
      throw createError({
        statusCode: 401,
        statusMessage: 'The API rejected this key.',
        data: { code: 'invalid_api_key' },
      });
    }

    if (e instanceof ModularApiError && e.status === 403) {
      throw createError({
        statusCode: 403,
        statusMessage: 'The API refused this key. Check that the Public API is enabled for the organization.',
        data: { code: 'forbidden' },
      });
    }

    if (e instanceof ModularApiError && e.status === 409) {
      throw createError({
        statusCode: 409,
        statusMessage: 'The organization cannot use the API right now. Check its plan, subscription and request quota in Modular DS.',
        data: { code: 'modular_api' },
      });
    }

    // A transport failure must not read as a bad key.
    if (e instanceof ModularTransportError) {
      throw createError({
        statusCode: 502,
        statusMessage: 'The Modular DS API could not be reached to verify the key, so it was not saved.',
        data: { code: 'transport' },
      });
    }

    const error = toH3Error(e);

    if (e instanceof ModularApiError) {
      const data = error.data as { code: string };
      error.data = { code: data.code };
    }

    throw error;
  }

  await setUserSession(event, { secure: { apiKey: token } });

  return { saved: true };
});
