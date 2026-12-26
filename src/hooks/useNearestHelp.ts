import { useEffect, useRef, useState } from 'react';
import { env } from '../config/env';
import { parseHelp, type NearbyHelp } from '../services/help';
import { fetchJson } from '../services/http';
import type { LngLat } from '../types';

export type HelpState = { status: 'loading' } | { status: 'failed' } | { status: 'not-covered' } | { status: 'ready'; places: NearbyHelp[] };

/** Looks up help near where the user was when this mounted. Null without a position or a server. */
export function useNearestHelp(position: LngLat | null): HelpState | null {
  const [state, setState] = useState<HelpState>({ status: 'loading' });
  // Asked once: the list must not reorder under the user's finger as they move.
  const from = useRef<LngLat | null>(null);
  from.current ??= position;
  const near = from.current;

  useEffect(() => {
    if (!near || !env.apiBaseUrl) return;
    const controller = new AbortController();
    fetchJson(`${env.apiBaseUrl}/help`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ near }),
      signal: controller.signal,
      timeoutMs: 10_000,
    })
      .then((raw) => {
        const places = parseHelp(raw);
        setState(places.length > 0 ? { status: 'ready', places } : { status: 'not-covered' });
      })
      .catch(() => !controller.signal.aborted && setState({ status: 'failed' }));
    return () => controller.abort();
  }, [near]);

  return near && env.apiBaseUrl ? state : null;
}
