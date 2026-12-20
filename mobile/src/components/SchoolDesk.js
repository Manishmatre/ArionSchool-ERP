import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../config/api';
import { colors } from '../config/theme';

export function today() {
  const now = new Date();
  return new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function displayName(record) {
  const info = record?.personalInfo;
  return [info?.firstName, info?.lastName].filter(Boolean).join(' ') || record?.name || record?.studentId || record?.staffId;
}
function message(error) {
  return error.response?.data?.message || error.message || 'Check your connection and retry.';
}

// Associate each response with its URL. Changing child, date or section never displays the last roster.
export function useRecords(url) {
  const [state, set] = useState(null);
  const [revision, update] = useState(0);
  const refresh = useCallback(() => update(n => n + 1), []);
  useFocusEffect(useCallback(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;
    api.get(url, { signal }).then(({ data }) => {
      if (!data.success) throw new Error(data.message);
      if (!signal.aborted) set({ url, revision, data: data.data ?? data });
    }).catch(error => {
      if (!signal.aborted) set({ url, revision, error: message(error) });
    });
    return () => controller.abort();
  }, [url, revision]));
  const current = state?.url === url && state?.revision === revision ? state : null;
  return { data: current?.data, error: current?.error, loading: Boolean(url && !current), refresh };
}

export function useAction() {
  const lock = useRef(false);
  const [state, set] = useState({ busy: false, error: '', success: '' });
  const run = async (action, success, done = () => {}) => {
    if (lock.current) return;
    lock.current = true;
    set({ busy: true, error: '', success: '' });
    try {
      const { data } = await action();
      if (!data.success) throw new Error(data.message);
      set({ busy: false, error: '', success });
      done();
    } catch (error) {
      set({ busy: false, error: message(error), success: '' });
    } finally {
      lock.current = false;
    }
  };
  return { ...state, run };
}

/** @param {{children: React.ReactNode, title?: string, records?: ReturnType<typeof useRecords>}} props */
export function Page({ children, title = '', records }) {
  return <ScrollView keyboardShouldPersistTaps="handled" style={s.page} contentContainerStyle={s.content}>
    {!!title && <Row><Text accessibilityRole="header" style={s.title}>{title}</Text>
      {records && <Button secondary label="Refresh" onPress={records.refresh} disabled={records.loading} />}</Row>}
    {records && <Status state={records} />}
    {children}
  </ScrollView>;
}
export function Status({ state }) {
  if (state.loading || state.busy) return <ActivityIndicator color={colors.primary} />;
  if (state.error) return <View style={s.group}><Text accessibilityRole="alert" style={s.error}>{state.error}</Text>
    {state.refresh && <Button label="Retry" onPress={state.refresh} />}</View>;
  return state.success ? <Text accessibilityLiveRegion="polite" style={s.success}>{state.success}</Text> : null;
}
export function Card({ title = '', children }) {
  return <View style={s.card}>{!!title && <Text style={s.heading}>{title}</Text>}{children}</View>;
}
export const Row = ({ children }) => <View style={s.row}>{children}</View>;
export const Note = ({ children }) => <Text style={s.note}>{children}</Text>;
export function Button({ label, onPress, secondary = false, disabled = false }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondary, (disabled || pressed) && s.dim]}>
    <Text style={[s.label, secondary && s.alt]}>{label}</Text>
  </Pressable>;
}
export function Choices({ values, value, choose }) {
  return <Row>{values.map(item => <Button key={item} secondary={value !== item}
    label={item.replace(/_/g, ' ')} onPress={() => choose(item)} />)}</Row>;
}
export function Field({ label, value, set, ...props }) {
  return <View style={s.group}><Text style={s.caption}>{label}</Text>
    <TextInput placeholder={label} accessibilityLabel={label} placeholderTextColor="#68768c"
      value={value} onChangeText={set} style={[s.input, props.multiline && s.area]} {...props} />
  </View>;
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  content: { padding: 16, paddingBottom: 44, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' },
  group: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  title: { fontSize: 22, color: '#132748', fontWeight: '800', flexGrow: 1 },
  card: { padding: 16, borderRadius: 18, gap: 12, backgroundColor: 'white', borderWidth: 1, borderColor: '#dfe6f1' },
  heading: { color: '#112748', fontSize: 18, fontWeight: '700' },
  note: { fontSize: 15, lineHeight: 22, color: '#40526b' },
  caption: { fontSize: 14, fontWeight: '600', color: '#344866' },
  input: { backgroundColor: '#fbfcfe', color: '#112748', padding: 12, fontSize: 16, borderWidth: 1,
    borderRadius: 10, minHeight: 46, borderColor: '#b9c9dd' },
  area: { minHeight: 88, textAlignVertical: 'top' },
  button: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, justifyContent: 'center',
    minHeight: 44, maxWidth: '100%', backgroundColor: colors.primary },
  secondary: { backgroundColor: '#eaf0fc' },
  label: { fontSize: 14, fontWeight: '700', textAlign: 'center', color: 'white', textTransform: 'capitalize' },
  alt: { color: '#224988' },
  dim: { opacity: 0.55 },
  error: { color: '#af2538', fontWeight: '600' },
  success: { color: '#02664c', fontWeight: '700' },
});
