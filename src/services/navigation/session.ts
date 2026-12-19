import { spokenDistance, type Translate, type TranslationKey } from '../../i18n';
import type { Language, LngLat, TravelMode, Units } from '../../types';
import type { AvoidanceZone } from '../avoidance/types';
import type { EvaluatedRoute, RoutingErrorCode } from '../routing/types';
import type { RerouteNotice } from '../routing/planTrip';
import { getProgress, OFF_ROUTE_M, prepareRoute, type NavigableRoute, type Progress } from './progress';
import { nextZoneAlert } from './zoneAlerts';

export interface Fix {
  coordinates: LngLat;
  accuracyM: number;
}

export type RerouteResult =
  | { ok: true; route: EvaluatedRoute; notice: RerouteNotice | null }
  | { ok: false; code: RoutingErrorCode };

export type RerouteState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'failed'; code: RoutingErrorCode };

export interface NavigationSnapshot {
  route: EvaluatedRoute;
  progress: Progress | null;
  reroute: RerouteState;
  /** What the current, rerouted trip no longer provides. */
  notice: RerouteNotice | null;
  alertZone: AvoidanceZone | null;
}

export interface NavigationOptions {
  route: EvaluatedRoute;
  zones: AvoidanceZone[];
  mode: TravelMode;
  units: Units;
  language: Language;
  t: Translate;
  speak: (text: string) => void;
  requestRoute: (from: LngLat) => Promise<RerouteResult>;
  now?: () => number;
}

const ANNOUNCE_M: Record<TravelMode, { early: number; now: number }> = {
  walking: { early: 80, now: 20 },
  driving: { early: 500, now: 80 },
};
export const REROUTE_NOTICES: Record<RerouteNotice, TranslationKey> = {
  zones: 'rerouteThroughZones',
  lighting: 'rerouteLightingLost',
};
const OFF_ROUTE_FIXES = 3;
const MAX_ACCURACY_M = 50;
export const REROUTE_COOLDOWN_MS = 15_000;
/** JS timers can stall while the phone is locked, so a hung request is expired by GPS fixes. */
export const REROUTE_EXPIRY_MS = 45_000;

/**
 * Turn-by-turn guidance, independent of React so it keeps working while the screen is locked
 * and nothing renders. Feed it with `handleFix`.
 */
export class NavigationSession {
  private snapshot: NavigationSnapshot;
  private navigable: NavigableRoute;
  private readonly listeners = new Set<() => void>();
  private readonly spoken = new Set<string>();
  private readonly alerted = new Set<string>();
  private readonly now: () => number;
  private alongM = 0;
  private offRouteFixes = 0;
  private lastFix: Fix | null = null;
  private rerouteStartedAt = -Infinity;
  /** Identifies the latest reroute request, so late answers to older ones are ignored. */
  private attempt = 0;
  private failureAnnounced = false;
  private stopped = false;

  constructor(private readonly options: NavigationOptions) {
    this.now = options.now ?? Date.now;
    this.navigable = prepareRoute(options.route);
    this.snapshot = {
      route: options.route,
      progress: null,
      reroute: { status: 'idle' },
      notice: null,
      alertZone: null,
    };
  }

  getSnapshot = (): NavigationSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  start(): void {
    this.stopped = false;
    this.speakFirstStep();
  }

  stop(): void {
    this.stopped = true;
    this.attempt += 1;
  }

  /** Retries a failed reroute at once, ignoring the cooldown. */
  retryReroute = (): void => {
    if (this.lastFix && this.snapshot.reroute.status === 'failed') this.startReroute(this.lastFix.coordinates);
  };

  handleFix(fix: Fix): void {
    if (this.stopped || this.snapshot.progress?.arrived || fix.accuracyM > MAX_ACCURACY_M) return;
    this.lastFix = fix;
    const { mode, zones, t, speak } = this.options;

    const progress = getProgress(this.navigable, fix.coordinates, this.alongM, mode);
    const alertZone = nextZoneAlert(fix.coordinates, zones, mode, this.alerted);
    this.update(alertZone ? { progress, alertZone } : { progress });
    if (alertZone) speak(t('zoneAhead'));

    if (progress.offRouteM > OFF_ROUTE_M[mode]) {
      this.handleOffRoute(fix.coordinates);
      return;
    }

    this.offRouteFixes = 0;
    this.alongM = progress.alongM;
    if (this.snapshot.reroute.status !== 'idle') this.cancelReroute();
    if (progress.arrived) speak(t('arrived'));
    else this.announceTurn(progress);
  }

  private handleOffRoute(from: LngLat): void {
    this.offRouteFixes += 1;
    const elapsed = this.now() - this.rerouteStartedAt;
    if (this.snapshot.reroute.status === 'running') {
      if (elapsed > REROUTE_EXPIRY_MS) this.failReroute('network');
      return;
    }
    if (this.offRouteFixes >= OFF_ROUTE_FIXES && elapsed > REROUTE_COOLDOWN_MS) this.startReroute(from);
  }

  private startReroute(from: LngLat): void {
    const { requestRoute, speak, t } = this.options;
    const attempt = ++this.attempt;
    this.rerouteStartedAt = this.now();
    this.update({ reroute: { status: 'running' } });
    // Automatic retries stay silent, otherwise a dead zone would repeat this every 15 seconds.
    if (!this.failureAnnounced) speak(t('rerouting'));
    requestRoute(from).then(
      (result) => {
        if (attempt !== this.attempt) return;
        if (result.ok) this.adopt(result.route, result.notice);
        else this.failReroute(result.code);
      },
      () => attempt === this.attempt && this.failReroute('unknown'),
    );
  }

  private failReroute(code: RoutingErrorCode): void {
    this.attempt += 1;
    this.update({ reroute: { status: 'failed', code } });
    if (this.failureAnnounced) return;
    this.failureAnnounced = true;
    this.options.speak(this.options.t('rerouteFailed'));
  }

  /** The user is back on the route, so any pending or failed reroute no longer matters. */
  private cancelReroute(): void {
    this.attempt += 1;
    this.failureAnnounced = false;
    this.update({ reroute: { status: 'idle' } });
  }

  private adopt(route: EvaluatedRoute, notice: RerouteNotice | null): void {
    this.navigable = prepareRoute(route);
    this.alongM = 0;
    this.offRouteFixes = 0;
    this.failureAnnounced = false;
    this.spoken.clear();
    const progress = this.lastFix
      ? getProgress(this.navigable, this.lastFix.coordinates, 0, this.options.mode)
      : null;
    this.update({ route, notice, progress, reroute: { status: 'idle' } });
    if (notice) this.options.speak(this.options.t(REROUTE_NOTICES[notice]));
    this.speakFirstStep();
  }

  private speakFirstStep(): void {
    const first = this.snapshot.route.steps[0];
    if (first) this.options.speak(first.instruction);
  }

  private announceTurn({ nextStep, nextStepIndex, distanceToNextM }: Progress): void {
    if (!nextStep) return;
    const { mode, units, language, t, speak } = this.options;
    const { early, now } = ANNOUNCE_M[mode];
    const earlyKey = `${nextStepIndex}-early`;
    const nowKey = `${nextStepIndex}-now`;
    if (distanceToNextM <= now) {
      if (this.spoken.has(nowKey)) return;
      this.spoken.add(nowKey).add(earlyKey);
      speak(nextStep.instruction);
    } else if (distanceToNextM <= early && !this.spoken.has(earlyKey)) {
      this.spoken.add(earlyKey);
      const distance = spokenDistance(distanceToNextM, units, language, t);
      speak(t('voiceIn', { distance, instruction: nextStep.instruction }));
    }
  }

  private update(patch: Partial<NavigationSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
