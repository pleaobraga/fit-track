import { useLocalSearchParams } from 'expo-router';

import ConnectScreen from '@/features/computer/ConnectScreen';

/** Configurações › Ligar ao computador, and the QR's link `fittrack://ligar?s=<room>`. */
export default function Ligar() {
  const { s } = useLocalSearchParams<{ s?: string }>();
  return <ConnectScreen key={s ?? 'camera'} />;
}
