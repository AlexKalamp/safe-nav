import { MaterialIcons } from '@expo/vector-icons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatClock, formatDistance, formatDuration } from '../i18n';
import type { AvoidanceZone } from '../services/avoidance/types';
import { REROUTE_NOTICES, type NavigationSnapshot } from '../services/navigation/session';
import type { RouteStep } from '../services/routing/types';
import { useSettings } from '../state/settings';
import { RISK_COLORS, shadow } from '../theme';
import { IconButton } from './IconButton';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

/** ORS manoeuvre codes 0–13. */
const MANEUVER_ICONS: IconName[] = [
  'turn-left', 'turn-right', 'turn-sharp-left', 'turn-sharp-right', 'turn-slight-left',
  'turn-slight-right', 'straight', 'roundabout-right', 'roundabout-right', 'u-turn-left',
  'flag', 'navigation', 'fork-left', 'fork-right',
];
const ARRIVE = 10;
/** Show the turn after next when it comes this soon after the next one. */
const THEN_WITHIN_M = 100;
const FOOTER_HEIGHT = 76;

const iconFor = (step: RouteStep): IconName => MANEUVER_ICONS[step.type] ?? 'straight';

interface Props extends Pick<NavigationSnapshot, 'progress' | 'reroute' | 'notice'> {
  alertZone: AvoidanceZone | null;
  foregroundOnly: boolean;
  /** False once the user has moved the map; the Re-centre button then shows. */
  following: boolean;
  muted: boolean;
  onRecenter: () => void;
  onOverview: () => void;
  onToggleMute: () => void;
  onRetryReroute: () => void;
  onOpenSafety: () => void;
  onEnd: () => void;
}

export function NavigationOverlay(props: Props) {
  const { progress, reroute, notice, alertZone, foregroundOnly, following, muted } = props;
  const { onRecenter, onOverview, onToggleMute, onRetryReroute, onOpenSafety, onEnd } = props;
  const { settings, t, colors } = useSettings();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const { units, language } = settings;
  const step = progress?.nextStep;
  const arrived = progress?.arrived ?? false;
  const following_ = progress?.followingStep;
  const showThen = !!following_ && following_.type !== ARRIVE && (progress?.followingGapM ?? Infinity) <= THEN_WITHIN_M;

  const card = (icon: IconName, text: string, accent: string) => (
    <View style={[styles.card, shadow, { backgroundColor: colors.surface, borderLeftColor: accent }]} accessibilityRole="alert">
      <MaterialIcons name={icon} size={20} color={accent} />
      <Text style={[styles.cardText, styles.cardBody, { color: colors.text }]}>{text}</Text>
    </View>
  );
  const onBanner = { color: colors.onBanner };

  return (
    <>
      <View style={[styles.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <View style={[styles.banner, shadow, { backgroundColor: colors.banner }]} accessibilityLiveRegion="polite">
          <View style={styles.bannerMain}>
            {reroute.status === 'running' ? (
              <Text style={[styles.street, onBanner]}>{t('rerouting')}</Text>
            ) : arrived ? (
              <>
                <MaterialIcons name="flag" size={44} color={colors.onBanner} />
                <Text style={[styles.street, onBanner]}>{t('arrived')}</Text>
              </>
            ) : step && progress ? (
              <>
                <View style={styles.turn}>
                  <MaterialIcons name={iconFor(step)} size={48} color={colors.onBanner} />
                  <Text style={[styles.turnDistance, onBanner]}>{formatDistance(progress.distanceToNextM, units, language)}</Text>
                </View>
                <View style={styles.bannerText}>
                  {/* The street is what people look for at a glance; the sentence is detail. */}
                  <Text style={[styles.street, onBanner]} numberOfLines={2}>{step.name || step.instruction}</Text>
                  {step.name ? (
                    <Text style={[styles.instruction, onBanner]} numberOfLines={2}>{step.instruction}</Text>
                  ) : null}
                </View>
              </>
            ) : (
              <Text style={[styles.street, onBanner]}>{t('locationWaiting')}</Text>
            )}
          </View>
          {showThen && following_ && !arrived && reroute.status !== 'running' && (
            <View style={[styles.then, { borderTopColor: 'rgba(255,255,255,0.22)' }]}>
              <Text style={[styles.thenLabel, onBanner]}>{t('then')}</Text>
              <MaterialIcons name={iconFor(following_)} size={22} color={colors.onBanner} />
              <Text style={[styles.thenText, onBanner]} numberOfLines={1}>{following_.name || following_.instruction}</Text>
            </View>
          )}
        </View>

        {reroute.status === 'failed' && (
          <View style={[styles.card, shadow, { backgroundColor: colors.warningSurface, borderLeftColor: colors.warning }]} accessibilityRole="alert">
            <MaterialIcons name="wrong-location" size={20} color={colors.warning} />
            <View style={styles.cardBody}>
              <Text style={[styles.cardText, { color: colors.warning }]}>{t('rerouteFailed')}</Text>
              <Text style={[styles.cardDetail, { color: colors.warning }]}>{t(`error.${reroute.code}`)}</Text>
              <Pressable onPress={onRetryReroute} hitSlop={10} accessibilityRole="button">
                <Text style={[styles.cardAction, { color: colors.primary }]}>{t('tryAgain')}</Text>
              </Pressable>
            </View>
          </View>
        )}
        {notice && card('warning-amber', t(REROUTE_NOTICES[notice]), colors.warning)}
        {alertZone &&
          card(
            'warning-amber',
            `${t('zoneAhead')}${alertZone.properties.name ? ` · ${alertZone.properties.name}` : ''}`,
            RISK_COLORS[alertZone.properties.riskLevel],
          )}
        {foregroundOnly && card('lock-open', t('foregroundOnly'), colors.muted)}
      </View>

      <View style={[styles.side, { bottom: insets.bottom + FOOTER_HEIGHT + (expanded ? 64 : 0) + 16 }]}>
        <IconButton icon={muted ? 'volume-off' : 'volume-up'} label={t(muted ? 'unmute' : 'mute')} active={muted} onPress={onToggleMute} />
        <IconButton icon="health-and-safety" label={t('safety')} onPress={onOpenSafety} />
      </View>

      {!following && (
        <View style={[styles.recenterWrap, { bottom: insets.bottom + FOOTER_HEIGHT + (expanded ? 64 : 0) + 20 }]} pointerEvents="box-none">
          <Pressable
            onPress={onRecenter}
            accessibilityRole="button"
            accessibilityLabel={t('recenter')}
            style={({ pressed }) => [styles.recenter, shadow, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}
          >
            <MaterialIcons name="navigation" size={20} color={colors.primary} />
            <Text style={[styles.recenterText, { color: colors.primary }]}>{t('recenterShort')}</Text>
          </Pressable>
        </View>
      )}

      <View style={[styles.footer, shadow, { paddingBottom: insets.bottom + 12, backgroundColor: colors.surface }]}>
        <Pressable
          onPress={() => setExpanded((open) => !open)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={styles.summaryRow}
        >
          <View style={styles.summary}>
            {progress && (
              <>
                <Text style={[styles.eta, { color: colors.safest }]}>{formatDuration(progress.remainingS, language)}</Text>
                <Text style={[styles.summaryDetail, { color: colors.muted }]}>
                  {formatDistance(progress.remainingM, units, language)}
                  {'  ·  '}
                  {t('arrive', { time: formatClock(new Date(Date.now() + progress.remainingS * 1000)) })}
                </Text>
              </>
            )}
          </View>
          <MaterialIcons name={expanded ? 'expand-more' : 'expand-less'} size={28} color={colors.muted} />
        </Pressable>
        {expanded && (
          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                setExpanded(false);
                onOverview();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, { borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <MaterialIcons name="alt-route" size={20} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>{t('overview')}</Text>
            </Pressable>
            <Pressable
              onPress={onEnd}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, styles.end, { opacity: pressed ? 0.85 : 1 }]}
            >
              <MaterialIcons name="close" size={20} color="#FFFFFF" />
              <Text style={[styles.actionText, { color: '#FFFFFF' }]}>{t('end')}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 10, right: 10, gap: 8 },
  banner: { borderRadius: 22, overflow: 'hidden' },
  bannerMain: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 100 },
  turn: { alignItems: 'center', minWidth: 72 },
  turnDistance: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bannerText: { flex: 1, gap: 2 },
  street: { flexShrink: 1, fontSize: 26, fontWeight: '700' },
  instruction: { fontSize: 15, opacity: 0.85 },
  then: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1 },
  thenLabel: { fontSize: 15, fontWeight: '600' },
  thenText: { flex: 1, fontSize: 15, fontWeight: '600' },
  side: { position: 'absolute', right: 12, gap: 10 },
  recenterWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  recenter: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 20, borderRadius: 23 },
  recenterText: { fontSize: 16, fontWeight: '700' },
  card: { borderRadius: 14, borderLeftWidth: 5, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardBody: { flex: 1 },
  cardText: { fontSize: 15, fontWeight: '500' },
  cardDetail: { fontSize: 13, marginTop: 2 },
  cardAction: { fontSize: 15, fontWeight: '700', marginTop: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 14, paddingHorizontal: 20 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', minHeight: 50 },
  summary: { flex: 1 },
  eta: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  summaryDetail: { fontSize: 15, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  action: { flex: 1, height: 50, borderRadius: 25, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionText: { fontSize: 17, fontWeight: '700' },
  end: { backgroundColor: '#CC3B3B', borderColor: '#CC3B3B' },
});
