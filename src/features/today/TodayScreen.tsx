import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/tokens';

export default function TodayScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hoje</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: 32,
  },
});
