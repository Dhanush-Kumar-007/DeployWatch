import { useCallback, useEffect, useRef, useState } from 'react';
import { extractApiError } from '@/api/axiosInstance';

export interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useFetch<T>(
  fetcher: () => Promise<T>,
  deps: readonly unknown[],
  enabled = true,
): FetchState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const requestIdRef = useRef(0);

  const reload = useCallback(() => {
    setTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const currentId = ++requestIdRef.current;
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (cancelled || requestIdRef.current !== currentId) return null;
        setLoading(true);
        setError(null);
        return fetcher();
      })
      .then((result) => {
        if (!cancelled && requestIdRef.current === currentId && result !== null) {
          setData(result);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled && requestIdRef.current === currentId) {
          setError(extractApiError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled && requestIdRef.current === currentId) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);

  return { data, loading: enabled ? loading : false, error, reload };
}
