import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../state/settings';
import { shadow } from '../theme';

interface Props {
  children: ReactNode;
  onDismiss?: () => void;
}

const DISMISS_DRAG = 90;

/** Slides up on mount; dragging the handle down past a threshold dismisses it. */
export function BottomSheet({ children, onDismiss }: Props) {
  const { colors } = useSettings();
  const insets = useSafeAreaInsets();
  const offset = useRef(new Animated.Value(400)).current;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
  }, [offset]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => offset.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > DISMISS_DRAG && dismissRef.current) {
          Animated.timing(offset, { toValue: 500, duration: 180, useNativeDriver: true }).start(() =>
            dismissRef.current?.(),
          );
        } else {
          Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    }),
  ).current;

  return (
    <Animated.View
      style={[
        styles.sheet,
        shadow,
        { backgroundColor: colors.surface, paddingBottom: insets.bottom + 12, transform: [{ translateY: offset }] },
      ]}
    >
      <View {...pan.panHandlers} style={styles.handleArea}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
      </View>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16 },
  handleArea: { alignItems: 'center', paddingVertical: 10 },
  handle: { width: 40, height: 5, borderRadius: 3 },
});
