import { useState } from 'react';
import { Alert } from 'react-native';
import { Banner, Body, Button, Field, H2, Screen, showError } from '../components/ui';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { clearToken } from '../lib/tokenStore';

export default function DeleteAccount() {
  const { signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | undefined>();

  async function run() {
    setBusy(true);
    setErr(undefined);
    try {
      await api.del('/auth/account', { password });
      await clearToken();
      await signOut();
    } catch (e) {
      if (e instanceof ApiError && e.errors?.password?.[0]) setErr(e.errors.password[0]);
      else showError(e, 'Could not delete your account');
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    Alert.alert('Delete account permanently?', 'Your profile, photos, posts and unused coins will be erased. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete forever', style: 'destructive', onPress: run },
    ]);
  }

  return (
    <Screen scroll>
      <H2>Delete your account</H2>
      <Banner tone="danger">This is permanent. Your profile, photos, posts and unused coins are erased and cannot be recovered.</Banner>
      <Body muted>Payment and safety records are kept without your identity, as required for accounting and fraud prevention.</Body>
      <Field label="Confirm your password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" error={err} />
      <Button title="Delete my account" variant="danger" onPress={confirm} loading={busy} disabled={!password} />
    </Screen>
  );
}
