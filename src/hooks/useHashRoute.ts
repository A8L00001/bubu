import { useCallback, useEffect, useState } from 'react';
import { parseRoute, type Route } from '../lib/router';

export type NavigateFn = (path: string, options?: { replace?: boolean }) => void;

export function useHashRoute(): [Route, NavigateFn] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback<NavigateFn>((path, options) => {
    const target = path.startsWith('#') ? path.slice(1) : path;
    const normalized = target.startsWith('/') ? target : `/${target}`;
    if (window.location.hash === `#${normalized}`) {
      window.scrollTo(0, 0);
      setRoute(parseRoute(normalized));
      return;
    }
    if (options?.replace) {
      window.history.replaceState(null, '', `#${normalized}`);
      setRoute(parseRoute(normalized));
      window.scrollTo(0, 0);
      return;
    }
    window.location.hash = normalized;
  }, []);

  return [route, navigate];
}
