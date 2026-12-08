import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { finishOAuthSignIn } from '@/auth/oauth';
import { Screen } from '@/components/Screen';
import { isDemoMode } from '@/lib/supabase';
import { colors } from '@/theme';

// Google sign-in returns here (ratnaaura://auth/callback?code=…). When Android opens this screen directly instead of
// handing the link to the waiting browser session, the login is finished here; then the user goes on to the app.
export default function AuthCallback() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [done, setDone] = useState(isDemoMode || typeof code !== 'string');

  useEffect(() => {
    if (isDemoMode || typeof code !== 'string') return;
    finishOAuthSignIn(code)
      .catch((err) => console.warn('Could not finish Google sign-in', err))
      .finally(() => setDone(true));
  }, [code]);

  if (done) return <Redirect href="/" />;
  return (
    <Screen>
      <View style={styles.center}>
        <ActivityIndicator color={colors.goldBright} size="large" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 96 },
});
