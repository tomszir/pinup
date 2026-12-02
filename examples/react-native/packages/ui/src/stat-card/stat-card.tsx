// Plain React Native. No DOM, no CSS: StyleSheet and core components only. On the canvas
// `react-native` is react-native-web; in the app it is React Native itself. RN has no data-ui
// attribute, so the root carries it as `dataSet` (react-native-web turns it into data-ui).
import { StyleSheet, Text, View } from 'react-native'

export interface Palette {
  bg: string
  ink: string
  muted: string
  accent: string
}

export const palettes: Record<'light' | 'dark', Palette> = {
  light: { bg: '#ffffff', ink: '#17171a', muted: '#6a6a70', accent: '#0f8a5f' },
  dark: { bg: '#151517', ink: '#f0f0ee', muted: '#a0a0a6', accent: '#4fd1a1' },
}

export function StatCard(props: { label: string; value: string; delta: string; palette: Palette }) {
  const { palette } = props
  return (
    // @ts-expect-error dataSet is react-native-web only; native ignores it.
    <View dataSet={{ ui: 'StatCard' }} style={[styles.card, { backgroundColor: palette.bg }]}>
      <Text style={[styles.label, { color: palette.muted }]}>{props.label}</Text>
      <Text style={[styles.value, { color: palette.ink }]}>{props.value}</Text>
      <Text style={[styles.delta, { color: palette.accent }]}>{props.delta}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { padding: 20, gap: 4 },
  label: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  value: { fontSize: 34, fontWeight: '800' },
  delta: { fontSize: 14, fontWeight: '600' },
})
