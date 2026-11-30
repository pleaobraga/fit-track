import { useRouter } from 'expo-router';

import { IconButton } from '@/ui/IconButton';
import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function TodayScreen() {
  const router = useRouter();
  return (
    <PlaceholderScreen
      title="Hoje"
      message="Chega numa próxima entrega."
      right={
        <IconButton
          icon="settings"
          accessibilityLabel="Configurações"
          onPress={() => router.push('/settings')}
        />
      }
    />
  );
}
