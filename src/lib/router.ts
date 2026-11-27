export type Route =
  | { name: 'home' }
  | { name: 'cards' }
  | { name: 'card-new' }
  | { name: 'card-edit'; id: string }
  | { name: 'card-import'; data?: string }
  | { name: 'elder' }
  | { name: 'run-intro'; id: string }
  | { name: 'run-step'; id: string; index: number }
  | { name: 'run-done'; id: string; recordId?: string }
  | { name: 'not-found' };

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseRoute(hash: string): Route {
  let raw = hash.trim();
  if (raw.startsWith('#')) raw = raw.slice(1);
  if (!raw) raw = '/';
  if (!raw.startsWith('/')) raw = `/${raw}`;

  const queryStart = raw.indexOf('?');
  const path = queryStart >= 0 ? raw.slice(0, queryStart) : raw;
  const query = queryStart >= 0 ? new URLSearchParams(raw.slice(queryStart + 1)) : null;

  const segments = path.split('/').filter(Boolean).map(safeDecode);

  if (segments.length === 0) return { name: 'home' };

  if (segments[0] === 'import' && segments.length === 1) {
    return { name: 'card-import', data: query?.get('d') ?? undefined };
  }

  if (segments[0] === 'cards') {
    if (segments.length === 1) return { name: 'cards' };
    if (segments.length === 2 && segments[1] === 'new') return { name: 'card-new' };
    if (segments.length === 3 && segments[2] === 'edit') {
      return { name: 'card-edit', id: segments[1] };
    }
    return { name: 'not-found' };
  }

  if (segments[0] === 'elder' && segments.length === 1) return { name: 'elder' };

  if (segments[0] === 'run' && segments[1]) {
    if (segments.length === 2) return { name: 'run-intro', id: segments[1] };
    if (segments.length === 4 && segments[2] === 'step') {
      const index = Number(segments[3]);
      if (Number.isInteger(index) && index >= 0) {
        return { name: 'run-step', id: segments[1], index };
      }
    }
    if (segments.length === 3 && segments[2] === 'done') {
      return { name: 'run-done', id: segments[1], recordId: query?.get('record') ?? undefined };
    }
  }

  return { name: 'not-found' };
}