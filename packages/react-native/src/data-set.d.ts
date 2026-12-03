// Augments react-native's core props with react-native-web's `dataSet` so RN components can set
// `dataSet={{ ui: 'Card' }}` under `exactOptionalPropertyTypes: true` without `@ts-expect-error`.
import 'react-native'

declare module 'react-native' {
  interface ViewProps {
    dataSet?: Record<string, string | undefined> | undefined
  }
  interface PressableProps {
    dataSet?: Record<string, string | undefined> | undefined
  }
  interface TextProps {
    dataSet?: Record<string, string | undefined> | undefined
  }
}
