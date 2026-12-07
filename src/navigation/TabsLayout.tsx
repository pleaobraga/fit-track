import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies } from '@/theme/tokens';
import { Icon, type IconName } from '@/ui/Icon';
import { TAB_BAR_HEIGHT } from '@/ui/layout';

import { TabBarButton } from './TabBarButton';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Treinos', icon: 'weightlifter' },
  { name: 'calendar', title: 'Calendário', icon: 'calendar' },
  { name: 'routines', title: 'Fichas', icon: 'routines' },
  { name: 'exercises', title: 'Exerc.', icon: 'dumbbell' },
  { name: 'analysis', title: 'Análises', icon: 'chart' },
  { name: 'settings', title: 'Config.', icon: 'settings' },
];

/**
 * The six tabs of the app (mockups 113 Option 3, 116 Option 2 & 117 Option 3), styled after the mockups'
 * tab bar. The second tab carries the title of its screen in full, "Calendário": at 10 pt it takes about
 * 47 dp of the 60 dp a tab has on the 360 dp screen.
 */
export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarVariant: 'uikit',
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarButton: (props) => <TabBarButton {...props} />,
        tabBarStyle: {
          // A custom height replaces the navigator's own, so the system inset is added here.
          height: TAB_BAR_HEIGHT + bottom,
          paddingBottom: bottom,
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.line1,
        },
        tabBarLabel: ({ focused, color, children }) => (
          <Text
            numberOfLines={1}
            style={{
              color,
              fontFamily: focused ? fontFamilies.semiBold : fontFamilies.medium,
              fontSize: 10,
              marginTop: 3,
            }}
          >
            {children}
          </Text>
        ),
      }}
    >
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => <Icon name={icon} size={20} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
