// React Native boards are React boards: `react-native` resolves to `react-native-web` on the
// canvas (see ./vite.ts), so <View> and <Text> render as DOM. Same API as @zvirb/pinup-react.
export {
  type ArtboardContext,
  defineBoard,
  reactRenderer,
  type Theme,
  useArtboard,
} from '@zvirb/pinup-react'
