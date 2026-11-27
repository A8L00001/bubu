import { describe, expect, it } from 'vitest';
import { parseRoute } from './router';

describe('parseRoute', () => {
  it('maps entry and child routes', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/')).toEqual({ name: 'home' });
    expect(parseRoute('#/cards')).toEqual({ name: 'cards' });
    expect(parseRoute('#/cards/new')).toEqual({ name: 'card-new' });
    expect(parseRoute('#/cards/demo-review/edit')).toEqual({
      name: 'card-edit',
      id: 'demo-review',
    });
  });

  it('maps elder routes', () => {
    expect(parseRoute('#/elder')).toEqual({ name: 'elder' });
    expect(parseRoute('#/run/demo-review')).toEqual({ name: 'run-intro', id: 'demo-review' });
    expect(parseRoute('#/run/demo-review/step/2')).toEqual({
      name: 'run-step',
      id: 'demo-review',
      index: 2,
    });
    expect(parseRoute('#/run/demo-review/done?record=r_123')).toEqual({
      name: 'run-done',
      id: 'demo-review',
      recordId: 'r_123',
    });
  });

  it('maps shared card import links', () => {
    expect(parseRoute('#/import?d=1.abc.def')).toEqual({
      name: 'card-import',
      data: '1.abc.def',
    });
    expect(parseRoute('#/import')).toEqual({ name: 'card-import', data: undefined });
  });

  it('decodes ids and rejects invalid paths', () => {
    expect(parseRoute('#/cards/a%20b/edit')).toEqual({ name: 'card-edit', id: 'a b' });
    expect(parseRoute('#/run/demo-review/step/abc')).toEqual({ name: 'not-found' });
    expect(parseRoute('#/run/demo-review/step/-1')).toEqual({ name: 'not-found' });
    expect(parseRoute('#/unknown')).toEqual({ name: 'not-found' });
  });
});