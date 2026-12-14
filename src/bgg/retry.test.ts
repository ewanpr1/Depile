import { describe, expect, it, vi } from 'vitest';
import thingsXml from './fixtures/things.xml?raw';
import { HttpBggClient, THING_BATCH } from './HttpBggClient';
import { backoffDelay, chunk, fetchTextWithRetry } from './retry';

const res = (status: number, body = '', headers: Record<string, string> = {}) =>
  new Response(status === 204 ? null : body, { status, headers });

function sequence(...responses: Response[]) {
  const fn = vi.fn<() => Promise<Response>>();
  for (const r of responses) fn.mockResolvedValueOnce(r);
  return fn;
}

describe('backoff', () => {
  it('double le délai et le plafonne', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => backoffDelay(n, 2000, 30_000))).toEqual([
      2000, 4000, 8000, 16000, 30000, 30000,
    ]);
  });
  it('découpe en lots', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('fetchTextWithRetry', () => {
  it('réessaie sur 202 jusqu’à la réponse 200', async () => {
    const sleep = vi.fn(async () => {});
    const doFetch = sequence(res(202), res(202), res(200, '<items/>'));
    await expect(fetchTextWithRetry(doFetch, { sleep, baseDelay: 100 })).resolves.toBe('<items/>');
    expect(doFetch).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => (c as unknown[])[0])).toEqual([100, 200]);
  });

  it('respecte Retry-After sur 429, plafonné', async () => {
    const sleep = vi.fn(async () => {});
    const doFetch = sequence(res(429, '', { 'Retry-After': '120' }), res(200, 'ok'));
    await fetchTextWithRetry(doFetch, { sleep, maxDelay: 30_000 });
    expect((sleep.mock.calls[0] as unknown[])[0]).toBe(30_000);
  });

  it('abandonne après le nombre d’essais avec une erreur claire', async () => {
    const sleep = async () => {};
    await expect(
      fetchTextWithRetry(sequence(res(503), res(503)), { sleep, attempts: 2 }),
    ).rejects.toMatchObject({
      kind: 'unavailable',
    });
    await expect(
      fetchTextWithRetry(sequence(res(429), res(429)), { sleep, attempts: 2 }),
    ).rejects.toMatchObject({
      kind: 'rate-limit',
    });
    await expect(
      fetchTextWithRetry(sequence(res(202), res(202)), { sleep, attempts: 2 }),
    ).rejects.toMatchObject({
      kind: 'queued',
    });
  });

  it('ne réessaie pas une erreur définitive', async () => {
    const doFetch = sequence(res(400));
    await expect(fetchTextWithRetry(doFetch, { sleep: async () => {} })).rejects.toMatchObject({
      kind: 'bad-response',
    });
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it('erreur réseau', async () => {
    await expect(
      fetchTextWithRetry(() => Promise.reject(new TypeError('Failed to fetch'))),
    ).rejects.toMatchObject({
      kind: expect.stringMatching(/network|offline/),
    });
  });
});

describe('HttpBggClient', () => {
  it(`regroupe les ids par lots de ${THING_BATCH} et passe par le proxy`, async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: URL) => {
        urls.push(String(url));
        return res(200, thingsXml);
      }),
    );
    const sleep = vi.fn(async () => {});
    const client = new HttpBggClient('https://proxy.example/', {}, sleep);
    const ids = Array.from({ length: 45 }, (_, i) => i + 1);
    await client.getThings([...ids, 1, 2]);
    vi.unstubAllGlobals();

    expect(urls).toHaveLength(3);
    expect(urls[0]).toMatch(/^https:\/\/proxy\.example\/xmlapi2\/thing\?id=1%2C2%2C/);
    expect(new URL(urls[2]!).searchParams.get('id')!.split(',')).toHaveLength(5);
    expect(new URL(urls[0]!).searchParams.get('stats')).toBe('1');
    // Pause entre les lots pour ménager BGG
    expect(sleep).toHaveBeenCalledTimes(2);
  });
});

describe('HttpBggClient.search', () => {
  it('un seul essai sur 429, avec le délai dans le message, et cache des résultats', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(res(429, '', { 'Retry-After': '24' }))
      .mockResolvedValueOnce(
        res(200, '<items><item id="1"><name type="primary" value="Azul"/></item></items>'),
      );
    vi.stubGlobal('fetch', fetchMock);
    const client = new HttpBggClient('https://proxy.example', {}, async () => {});
    await expect(client.search('azul')).rejects.toMatchObject({
      kind: 'rate-limit',
      message: 'BGG demande de ralentir. Réessaie dans 24 s.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await client.search('azul')).toHaveLength(1);
    expect(await client.search(' Azul ')).toHaveLength(1);
    vi.unstubAllGlobals();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
