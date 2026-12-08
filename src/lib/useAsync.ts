import { useEffect, useState } from 'react';

/**
 * Runs `fn` whenever `key` changes and tracks loading / error state.
 * `key` must encode every input `fn` depends on.
 */
export function useAsync<T>(fn: () => Promise<T>, key: string) {
  const [nonce, setNonce] = useState(0);
  const fullKey = `${key}#${nonce}`;
  const [state, setState] = useState<{ key: string; data?: T; error?: unknown }>({ key: '' });

  useEffect(() => {
    let cancelled = false;
    fn().then(
      (data) => !cancelled && setState({ key: fullKey, data }),
      (error) => !cancelled && setState({ key: fullKey, error }),
    );
    return () => {
      cancelled = true;
    };
    // `fullKey` captures all inputs of `fn` by contract.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey]);

  const current = state.key === fullKey;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: !current,
    reload: () => setNonce((n) => n + 1),
  };
}
