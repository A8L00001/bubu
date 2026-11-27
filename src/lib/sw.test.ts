import fs from 'node:fs';
import vm from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

const source = fs.readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
const scope = 'https://example.test/zcwl/';
const prefix = 'zcwl-%2Fzcwl%2F-';
const shellName = `${prefix}shell-v1`;
const assetName = `${prefix}assets-v1`;

type TestRequest = { method: string; mode: string; url: string };
function setup() {
  const handlers = new Map<string, (event: unknown) => void>();
  const contents = new Map<string, Map<string, Response>>();
  const put = vi.fn(async (name: string, key: string, response: Response) => {
    contents.get(name)!.set(key, response);
  });
  const keyOf = (request: string | TestRequest) => typeof request === 'string' ? request : request.url;
  const caches = {
    keys: vi.fn(async () => [...contents.keys()]),
    delete: vi.fn(async (name: string) => contents.delete(name)),
    open: vi.fn(async (name: string) => {
      if (!contents.has(name)) contents.set(name, new Map());
      return {
        match: vi.fn(async (request: string | TestRequest) => contents.get(name)!.get(keyOf(request))),
        put: (request: string | TestRequest, response: Response) => put(name, keyOf(request), response),
        addAll: vi.fn(async () => {}),
      };
    }),
  };
  const fetch = vi.fn(async () => new Response('network', { status: 200 }));
  vm.runInNewContext(source, {
    URL, Response, AbortController, setTimeout, clearTimeout, caches, fetch,
    self: {
      location: { href: `${scope}sw.js`, origin: 'https://example.test' },
      addEventListener: (name: string, handler: (event: unknown) => void) => handlers.set(name, handler),
      skipWaiting: vi.fn(),
      clients: { claim: vi.fn() },
    },
  });
  const seed = (name: string, url: string, text: string) => {
    if (!contents.has(name)) contents.set(name, new Map());
    contents.get(name)!.set(url, new Response(text));
  };
  const dispatch = (request: TestRequest) => {
    let response: Promise<Response> | undefined;
    const background: Promise<unknown>[] = [];
    handlers.get('fetch')!({
      request,
      respondWith(value: Promise<Response>) { response = value; },
      waitUntil(value: Promise<unknown>) { background.push(value); },
    });
    return { response, background };
  };
  const navigation = () => dispatch({ method: 'GET', mode: 'navigate', url: scope });
  return { handlers, contents, caches, fetch, put, seed, dispatch, navigation };
}

afterEach(() => vi.useRealTimers());

describe('Service Worker isolation and recovery', () => {
  it('deletes only outdated caches belonging to this app scope', async () => {
    const sw = setup();
    for (const name of [shellName, assetName, `${prefix}shell-old`, 'other-app-cache', 'zcwl-%2Fother%2F-shell-old', 'shell-v1']) {
      sw.contents.set(name, new Map());
    }
    let work: Promise<unknown> | undefined;
    sw.handlers.get('activate')!({ waitUntil(value: Promise<unknown>) { work = value; } });
    await work;
    expect(sw.caches.delete.mock.calls).toEqual([[`${prefix}shell-old`]]);
    expect(sw.contents.has('other-app-cache')).toBe(true);
    expect(sw.contents.has(shellName)).toBe(true);
  });

  it('does not intercept requests outside its path, cross-origin requests or writes', () => {
    const sw = setup();
    for (const request of [
      { method: 'GET', mode: 'navigate', url: 'https://example.test/other/' },
      { method: 'GET', mode: 'navigate', url: 'https://other.test/zcwl/' },
      { method: 'POST', mode: 'navigate', url: scope },
    ]) expect(sw.dispatch(request).response).toBeUndefined();
    expect(sw.fetch).not.toHaveBeenCalled();
  });

  it('falls back to its own shell on HTTP 503 without using foreign caches', async () => {
    const sw = setup();
    sw.seed('other-app-cache', `${scope}index.html`, 'foreign shell');
    sw.seed(shellName, `${scope}index.html`, 'our shell');
    sw.fetch.mockResolvedValue(new Response('unavailable', { status: 503 }));
    const response = await sw.navigation().response!;
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('our shell');
  });

  it('preserves the original HTTP error when no cached shell exists', async () => {
    const sw = setup();
    sw.fetch.mockResolvedValue(new Response('unavailable', { status: 503 }));
    expect((await sw.navigation().response!).status).toBe(503);
  });

  it('recovers the shell when offline and does not search unrelated caches', async () => {
    const sw = setup();
    sw.seed(shellName, `${scope}index.html`, 'offline shell');
    sw.fetch.mockRejectedValue(new Error('offline'));
    expect(await (await sw.navigation().response!).text()).toBe('offline shell');
    sw.contents.get(shellName)!.clear();
    sw.seed('other-app-cache', `${scope}index.html`, 'foreign shell');
    expect((await sw.navigation().response!).type).toBe('error');
  });

  it('falls back after the navigation timeout rather than hanging on weak networks', async () => {
    vi.useFakeTimers();
    const sw = setup();
    sw.seed(shellName, `${scope}index.html`, 'timeout shell');
    sw.fetch.mockImplementation((_request?: unknown, options?: { signal: AbortSignal }) =>
      new Promise<Response>((_resolve, reject) => {
        options!.signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    );
    const response = sw.navigation().response!;
    await vi.advanceTimersByTimeAsync(5000);
    expect(await (await response).text()).toBe('timeout shell');
  });

  it('still serves a successful network response if cache writes fail', async () => {
    const sw = setup();
    sw.put.mockRejectedValue(new Error('quota exceeded'));
    expect(await (await sw.navigation().response!).text()).toBe('network');
    expect(await (await sw.dispatch({ method: 'GET', mode: 'cors', url: `${scope}asset.js` }).response!).text()).toBe('network');
  });

  it('keeps cached-asset refresh alive with waitUntil and stores it in its own cache', async () => {
    const sw = setup();
    const url = `${scope}manifest.webmanifest`;
    sw.seed(shellName, url, 'cached manifest');
    const event = sw.dispatch({ method: 'GET', mode: 'cors', url });
    expect(await (await event.response!).text()).toBe('cached manifest');
    expect(event.background).toHaveLength(1);
    await Promise.all(event.background);
    expect(await sw.contents.get(assetName)!.get(url)!.text()).toBe('network');
  });
});
