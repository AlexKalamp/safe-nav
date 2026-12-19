import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDistance, formatDuration } from '../i18n';
import type { AvoidanceZone } from '../services/avoidance/types';
import { REROUTE_NOTICES, type NavigationSnapshot } from '../services/navigation/session';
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

interface Props extends Pick<NavigationSnapshot, 'progress' | 'reroute' | 'notice'> {
  alertZone: AvoidanceZone | null;
  foregroundOnly: boolean;
  onRetryReroute: () => void;
  onOpenSafety: () => void;
  onEnd: () => void;
}

export function NavigationOverlay(props: Props) {
  const { progress, reroute, notice, alertZone, foregroundOnly, onRetryReroute, onOpenSafety, onEnd } = props;
  const { settings, t, colors } = useSettings();
  const insets = useSafeAreaInsets();
  const { units, language } = settings;
  const step = progress?.nextStep;
  const arrived = progress?.arrived ?? false;

  const card = (icon: IconName, text: string, accent: string) => (
    <View style={[styles.card, shadow, { backgroundColor: colors.surface, borderLeftColor: accent }]} accessibilityRole="alert">
      <MaterialIcons name={icon} size={20} color={accent} />
      <Text style={[styles.cardText, styles.cardBody, { color: colors.text }]}>{text}</Text>
    </View>
  );

  return (
    <>
      <View style={[styles.banner, shadow, { top: insets.top + 8, backgroundColor: colors.primary }]} accessibilityLiveRegion="polite">
        {reroute.status === 'running' ? (
          <Text style={[styles.instruction, { color: colors.onPrimary }]}>{t('rerouting')}</Text>
        ) : arrived ? (
          <>
            <MaterialIcons name="flag" size={40} color={colors.onPrimary} />
            <Text style={[styles.instruction, { color: colors.onPrimary }]}>{t('arrived')}</Text>
          </>
        ) : step ? (
          <>
            <View style={styles.turn}>
              <MaterialIcons name={MANEUVER_ICONS[step.type] ?? 'straight'} size={40} color={colors.onPrimary} />
              <Text style={[styles.turnDistance, { color: colors.onPrimary }]}>
                {formatDistance(progress.distanceToNextM, units, language)}
              </Text>
            </View>
            <Text style={[styles.instruction, { color: colors.onPrimary }]} numberOfLines={3}>{step.instruction}</Text>
          </>
        ) : (
          <Text style={[styles.instruction, { color: colors.onPrimary }]}>{t('locationWaiting')}</Text>
        )}
      </View>

      <View style={[styles.cards, { top: insets.top + 130 }]} pointerEvents="box-none">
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

      <View style={[styles.safety, { bottom: insets.bottom + 96 }]}>
        <IconButton icon="health-and-safety" label={t('safety')} onPress={onOpenSafety} />
      </View>

      <View style={[styles.footer, shadow, { paddingBottom: insets.bottom + 12, backgroundColor: colors.surface }]}>
        <View style={styles.summary}>
          {progress && (
            <>
              <Text style={[styles.eta, { color: colors.text }]}>{formatDuration(progress.remainingS, language)}</Text>
              <Text style={{ color: colors.muted, fontSize: 15 }}>
                {formatDistance(progress.remainingM, units, language)} {t('remaining')}
              </Text>
            </>
          )}
        </View>
        <Pressable
          onPress={onEnd}
          accessibilityRole="button"
          style={({ pressed }) => [styles.end, { backgroundColor: '#CC3B3B', opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.endText}>{t('end')}</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', left: 12, right: 12, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 96 },
  turn: { alignItems: 'center', minWidth: 64 },
  turnDistance: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  instruction: { flex: 1, fontSize: 20, fontWeight: '600' },
  safety: { position: 'absolute', right: 12 },
  cards: { position: 'absolute', left: 12, right: 12, gap: 8 },
  card: { borderRadius: 14, borderLeftWidth: 5, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardBody: { flex: 1 },
  cardText: { fontSize: 15, fontWeight: '500' },
  cardDetail: { fontSize: 13, marginTop: 2 },
  cardAction: { fontSize: 15, fontWeight: '700', marginTop: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' },
  summary: { flex: 1 },
  eta: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  end: { height: 50, paddingHorizontal: 28, borderRadius: 25, justifyContent: 'center' },
  endText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
