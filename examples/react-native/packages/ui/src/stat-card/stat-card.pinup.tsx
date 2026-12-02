import { defineBoard } from '@zvirb/pinup-react-native'
import { palettes, StatCard } from './stat-card.tsx'

// RN styles can't read CSS variables, so the theme comes from the artboard context.
export default defineBoard({
  title: 'Stat card',
  group: 'Components',
  artboards: [
    {
      id: 'default',
      title: 'Default',
      device: 'mobile',
      height: 160,
      render: ({ theme }) => (
        <StatCard
          label="Weekly runs"
          value="42 km"
          delta="+12% vs last week"
          palette={palettes[theme.id === 'dark' ? 'dark' : 'light']}
        />
      ),
    },
  ],
})
