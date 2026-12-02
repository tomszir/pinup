// React Native UI on the canvas, through react-native-web. The Expo app (apps/mobile in a real
// monorepo) imports the same package and renders it natively.

import react from '@vitejs/plugin-react'
import { defineConfig } from '@zvirb/pinup-core'
import { reactNative } from '@zvirb/pinup-react-native/vite'

export default defineConfig({
  name: 'React Native example',
  boundary: { ui: ['packages/ui/src'], forbid: ['expo-router', '@react-navigation/*'] },
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' }, background: '#ffffff' },
    { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' }, background: '#151517' },
  ],
  vite: { plugins: [react(), reactNative()] },
})
