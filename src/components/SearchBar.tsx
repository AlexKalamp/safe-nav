import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { geocoder, MIN_SEARCH_LENGTH, suggester, type Place } from '../services/routing';
import { useSettings } from '../state/settings';
import { shadow } from '../theme';
import { samePlace, type PlaceLists } from '../state/placesModel';
import type { LngLat } from '../types';
import { IconButton } from './IconButton';

interface Props {
  placeholder: string;
  places: PlaceLists;
  /** Opens the keyboard at once, used when choosing a start point. */
  autoFocus?: boolean;
  /** Adds a "My location" row. */
  onMyLocation?: () => void;
  onClearRecent: () => void;
  near: LngLat;
  selected: Place | null;
  onSelect: (place: Place) => void;
  onClear: () => void;
  onOpenSettings: () => void;
}

type SearchState = 'idle' | 'loading' | 'empty' | 'error';

export function SearchBar(props: Props) {
  const { placeholder, places, autoFocus, onMyLocation, onClearRecent } = props;
  const { near, selected, onSelect, onClear, onOpenSettings } = props;
  const { settings, t, colors } = useSettings();
  const [text, setText] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [state, setState] = useState<SearchState>('idle');
  /** The text last given a full search, rather than suggestions while typing. */
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  // In a browser, pressing a result blurs the field before the press lands, which would hide the
  // list under the pointer. Hiding it a moment later lets the press through.
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(blurTimer.current), []);
  const onFocus = () => {
    clearTimeout(blurTimer.current);
    setFocused(true);
  };
  const onBlur = () => {
    if (Platform.OS !== 'web') return setFocused(false);
    blurTimer.current = setTimeout(() => setFocused(false), 250);
  };
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const controller = useRef<AbortController | null>(null);
  const nearRef = useRef(near);
  nearRef.current = near;

  useEffect(() => setText(selected?.title ?? ''), [selected]);

  const run = (full: boolean) => {
    const query = text.trim();
    controller.current?.abort();
    clearTimeout(typingTimer.current);
    setSubmitted(full ? text : null);
    if (query.length < MIN_SEARCH_LENGTH) {
      setResults([]);
      setState('idle');
      return;
    }
    const current = new AbortController();
    controller.current = current;
    setState('loading');
    (full ? geocoder : suggester)
      .search(query, { language: settings.language, near: nearRef.current, signal: current.signal })
      .then((places) => {
        if (current.signal.aborted) return;
        setResults(places);
        setState(places.length || !full ? 'idle' : 'empty');
      })
      .catch(() => {
        if (current.signal.aborted) return;
        // Without suggestions, the row for a full search is still there.
        setResults([]);
        setState(full ? 'error' : 'idle');
      });
  };

  useEffect(() => {
    if (!focused || text === selected?.title || text === submitted) return;
    typingTimer.current = setTimeout(() => run(false), 350);
    return () => clearTimeout(typingTimer.current);
    // `run` reads the latest state; only typing should trigger a search.
  }, [text, focused]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => controller.current?.abort(), []);

  const choose = (place: Place) => {
    Keyboard.dismiss();
    setResults([]);
    setState('idle');
    onSelect(place);
  };

  // Saved and recent places until something is typed.
  const browsing = focused && (text.trim() === '' || text === selected?.title);
  const rows: { place: Place; icon: 'place' | 'star' | 'history' }[] = browsing
    ? [
        ...places.saved.map((place) => ({ place, icon: 'star' as const })),
        ...places.recent
          .filter((r) => !places.saved.some((s) => samePlace(s, r)))
          .map((place) => ({ place, icon: 'history' as const })),
      ]
    : results.map((place) => ({ place, icon: 'place' as const }));
  const canSearch = !browsing && text.trim().length >= MIN_SEARCH_LENGTH && (text !== submitted || state === 'error');
  const showList = focused && (rows.length > 0 || canSearch || state !== 'idle' || (browsing && !!onMyLocation));
  const message =
    state === 'empty' ? t('noResults')
    : state === 'error' ? t('searchFailed')
    : null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.row}>
        <View style={[styles.bar, shadow, { backgroundColor: colors.surface }]}>
          <MaterialIcons name="search" size={22} color={colors.muted} />
          <TextInput
            ref={input}
            value={text}
            onChangeText={setText}
            onFocus={onFocus}
            onBlur={onBlur}
            onSubmitEditing={() => run(true)}
            // Keep the field focused after Search, since the results list only shows while it is.
            submitBehavior="submit"
            blurOnSubmit={false}
            placeholder={placeholder}
            autoFocus={autoFocus}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.input, { color: colors.text }]}
            accessibilityLabel={placeholder}
          />
          {state === 'loading' && <ActivityIndicator color={colors.muted} />}
          {text.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('clear')}
              hitSlop={10}
              onPress={() => {
                controller.current?.abort();
                setText('');
                setSubmitted(null);
                setResults([]);
                setState('idle');
                onClear();
              }}
            >
              <MaterialIcons name="close" size={22} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <IconButton icon="tune" label={t('settings')} onPress={onOpenSettings} />
      </View>
      {(showList || (focused && message)) && (
        <View style={[styles.list, shadow, { backgroundColor: colors.surface }]}>
          {message && <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>}
          <FlatList
            data={rows}
            keyExtractor={({ place, icon }) => `${icon}-${place.id}`}
            ListHeaderComponent={
              browsing && onMyLocation ? (
                <Pressable onPress={() => { Keyboard.dismiss(); onMyLocation(); }} style={styles.item} accessibilityRole="button">
                  <MaterialIcons name="my-location" size={20} color={colors.primary} />
                  <Text style={[styles.title, { color: colors.text }]}>{t('myLocation')}</Text>
                </Pressable>
              ) : undefined
            }
            ListFooterComponent={
              canSearch ? (
                <Pressable
                  onPress={() => {
                    // In a browser the press takes the focus, and the list only shows with it.
                    input.current?.focus();
                    run(true);
                  }}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.raised }]}
                  accessibilityRole="button"
                >
                  <MaterialIcons name="search" size={20} color={colors.primary} />
                  <Text style={[styles.title, styles.itemText, { color: colors.primary }]} numberOfLines={1}>{t('searchFor', { text: text.trim() })}</Text>
                </Pressable>
              ) : browsing && places.recent.length > 0 ? (
                <Pressable onPress={onClearRecent} style={styles.item} accessibilityRole="button">
                  <Text style={[styles.subtitle, { color: colors.primary }]}>{t('clearRecent')}</Text>
                </Pressable>
              ) : undefined
            }
            keyboardShouldPersistTaps="handled"
            renderItem={({ item: { place: item, icon } }) => (
              <Pressable
                onPress={() => choose(item)}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.raised }]}
                accessibilityRole="button"
              >
                <MaterialIcons name={icon} size={20} color={colors.muted} />
                <View style={styles.itemText}>
                  <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
                  {item.subtitle ? (
                    <Text style={[styles.subtitle, { color: colors.muted }]} numberOfLines={1}>{item.subtitle}</Text>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { flex: 1, height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  // Browsers give text fields a minimum width, which would push the clear button out of the bar.
  input: { flex: 1, minWidth: 0, fontSize: 17, height: '100%', outlineWidth: 0, outlineStyle: 'solid' },
  list: { borderRadius: 18, maxHeight: 320, overflow: 'hidden', paddingVertical: 4 },
  message: { paddingHorizontal: 16, paddingVertical: 12, fontSize: 15 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  itemText: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600' },
  subtitle: { fontSize: 14, marginTop: 2 },
});
