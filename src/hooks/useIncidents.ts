import { useCallback, useEffect, useMemo, useState } from 'react';
import { env } from '../config/env';
import type { AvoidanceZone } from '../services/avoidance';
import { fetchJson } from '../services/http';
import { groupBySpot, incidentsOnRoute, incidentToZone, isAvoidable, isCovered, isCurrent, parseIncidents, type Incident, type IncidentData } from '../services/incidents';
import type { EvaluatedRoute } from '../services/routing';
import type { Language, LngLat } from '../types';

export interface IncidentQuestion {
  incident: Incident;
  /** 1-based position among the incidents on this route. */
  index: number;
  total: number;
  /** False when the trip starts or ends there. */
  avoidable: boolean;
}

export type IncidentCoverage = 'unchecked' | 'failed' | 'not-covered' | 'none' | 'found';

interface Options {
  /** Street crimes concern people on foot, so other trips are not checked. */
  enabled: boolean;
  language: Language;
  /** Answers last for one trip: they are forgotten when this changes. */
  tripId: string | null;
}

/** Reported crimes, and which of them the user chose to go around on this trip. */
export function useIncidents({ enabled, language, tripId }: Options) {
  const [data, setData] = useState<IncidentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [answers, setAnswers] = useState<Record<string, 'avoid' | 'keep'>>({});
  /** Spots to go around. Set once every question is answered, so the route is planned again only once. */
  const [avoided, setAvoided] = useState<Incident[]>([]);

  useEffect(() => {
    if (!env.apiBaseUrl) return;
    const controller = new AbortController();
    fetchJson(`${env.apiBaseUrl}/incidents`, { signal: controller.signal })
      .then((raw) => setData(parseIncidents(raw)))
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setAnswers({});
    setAvoided([]);
  }, [tripId]);

  const current = useMemo(() => {
    const now = new Date();
    return data?.incidents.filter((i) => isCurrent(i, now)) ?? [];
  }, [data]);

  const incidentZones = useMemo<AvoidanceZone[]>(
    () => (enabled ? avoided.map((i) => incidentToZone(i, language)) : []),
    [avoided, enabled, language],
  );

  /** What is known about `route`, and the next question about it, if any. */
  const check = useCallback(
    (route: EvaluatedRoute | null, ends: LngLat[]): { coverage: IncidentCoverage; question: IncidentQuestion | null; pending: IncidentQuestion[] } => {
      if (!enabled || !route || (!data && !failed)) return { coverage: 'unchecked', question: null, pending: [] };
      if (!data) return { coverage: 'failed', question: null, pending: [] };
      const found = incidentsOnRoute(current, route.geometry);
      const pending = found
        .map((incident, i) => ({ incident, index: i + 1, total: found.length, avoidable: isAvoidable(incident, ends) }))
        .filter(({ incident }) => !answers[incident.id]);
      const covered = ends.some((end) => isCovered(data, end));
      return {
        coverage: found.length > 0 ? 'found' : covered ? 'none' : 'not-covered',
        question: pending[0] ?? null,
        pending,
      };
    },
    [answers, current, data, enabled, failed],
  );

  /** How many reported crimes a route passes, whatever was answered about them. */
  const countOn = useCallback(
    (route: EvaluatedRoute) => (enabled ? incidentsOnRoute(current, route.geometry).length : 0),
    [current, enabled],
  );

  /** Records answers. `remaining` is how many questions are left after these. */
  const answer = useCallback(
    (incidents: Incident[], choice: 'avoid' | 'keep', remaining: number) => {
      const next = { ...answers };
      for (const { id } of incidents) next[id] = choice;
      setAnswers(next);
      if (remaining > 0) return;
      const chosen = current.filter(({ id }) => next[id] === 'avoid');
      setAvoided((before) => (before.length === chosen.length && before.every((i) => chosen.includes(i)) ? before : chosen));
    },
    [answers, current],
  );

  /** Every place with a current report, for the map. */
  const spots = useMemo(() => groupBySpot(current), [current]);

  return { spots, incidentZones, check, countOn, answer };
}
