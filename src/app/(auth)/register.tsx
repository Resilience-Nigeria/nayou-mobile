import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { DateField } from '../../components/DateField';
import { Banner, Body, Button, Chip, Field, H1, Row, Screen, showError } from '../../components/ui';
import { ApiError, api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { API_URL, SITE_URL } from '../../lib/config';
import { GENDERS, type PublicConfig, type StateItem } from '../../lib/types';
import { colors, font, space } from '../../theme/theme';

export default function Register() {
  const { signUp } = useAuth();
  const config = useQuery({ queryKey: ['config'], queryFn: () => api.get<PublicConfig>('/config') });
  const states = useQuery({ queryKey: ['states'], queryFn: () => api.get<StateItem[]>('/states') });

  const [f, setF] = useState({ display_name: '', username: '', referral_username: '', email: '', password: '', phone: '', date_of_birth: '', gender: '', state_code: '' });
  const [terms, setTerms] = useState(false);
  const [pickState, setPickState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string[]>>({});
  const [uname, setUname] = useState<{ checking: boolean; ok?: boolean; reason?: string | null }>({ checking: false });
  useEffect(() => {
    const u = f.username.trim().toLowerCase();
    if (u.length < 3) { setUname({ checking: false }); return; }
    setUname({ checking: true });
    const t = setTimeout(async () => {
      try {
        const r = await api.get<{ available: boolean; reason: string | null }>('/auth/username-available', { username: u });
        setUname({ checking: false, ok: r.available, reason: r.reason });
      } catch { setUname({ checking: false }); }
    }, 450);
    return () => clearTimeout(t);
  }, [f.username]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const minAge = Number(config.data?.['auth.min_age'] ?? 18);
  const bonus = Number(config.data?.['coins.welcome_bonus'] ?? 0);
  const latestBirth = new Date(new Date().getFullYear() - minAge, new Date().getMonth(), new Date().getDate()); // youngest allowed
  const minPw = Number(config.data?.['auth.password_min_length'] ?? 8);

  async function submit() {
    setBusy(true);
    setErr({});
    try {
      await signUp({
        ...f, username: f.username.trim().toLowerCase(), referral_username: f.referral_username.trim().replace(/^@/, '').toLowerCase() || null, email: f.email.trim(), phone: f.phone || null, state_code: f.state_code || null,
        accepted_terms: terms, accepted_privacy: terms,
      });
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setErr(e.errors);
      else showError(e, 'Could not create your account');
    } finally {
      setBusy(false);
    }
  }

  const stateName = states.data?.find((s) => s.code === f.state_code)?.name;

  return (
    <Screen scroll>
      <H1>Create your account</H1>
      {bonus > 0 ? <Banner tone="info">{`You'll get ${bonus} free coins to start chatting.`}</Banner> : null}
      <Field label="First name or nickname" value={f.display_name} onChangeText={set('display_name')} error={err.display_name?.[0]} hint="No phone numbers or social handles in your name." />
      <Field label="Username" value={f.username} onChangeText={(v) => set('username')(v.replace(/[^a-zA-Z0-9_]/g, ''))} autoCapitalize="none" autoCorrect={false} maxLength={30}
        error={err.username?.[0] ?? (uname.ok === false ? uname.reason ?? undefined : undefined)}
        hint={uname.checking ? 'Checking…' : uname.ok ? '✓ Available' : 'Your unique @name. Friends use it to invite you, and you put it in bank transfers.'} />
      <Field label="Email" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" error={err.email?.[0]} />
      <Field label="Password" value={f.password} onChangeText={set('password')} secureTextEntry error={err.password?.[0]} hint={`At least ${minPw} characters.`} />
      <Field label="Phone (optional)" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={err.phone?.[0]} hint="Never shown to anyone." />
      <Field label="Invited by? Their username (optional)" value={f.referral_username} onChangeText={set('referral_username')} autoCapitalize="none" autoCorrect={false} error={err.referral_username?.[0]} hint="They earn coins when you join with their username." />
      <DateField label="Date of birth" value={f.date_of_birth} onChange={set('date_of_birth')} maxDate={latestBirth} error={err.date_of_birth?.[0]} hint={`You must be at least ${minAge}.`} />

      <View style={{ gap: 6 }}>
        <Text style={font.label}>I am a</Text>
        <Row style={{ flexWrap: 'wrap', gap: space.sm }}>
          {GENDERS.map(([k, label]) => <Chip key={k} label={label} selected={f.gender === k} onPress={() => set('gender')(k)} />)}
        </Row>
        {err.gender?.[0] ? <Text style={{ color: colors.danger, fontSize: 13 }}>{err.gender[0]}</Text> : null}
      </View>

      {states.error || config.error ? (
        <Banner tone="warn">
          <Text style={font.body}>Could not reach the server{__DEV__ ? ` at ${API_URL}` : ''}. Check your connection.</Text>
          <Pressable onPress={() => { states.refetch(); config.refetch(); }}><Text style={{ color: colors.primary, fontWeight: '700', marginTop: 6 }}>Try again</Text></Pressable>
        </Banner>
      ) : null}
      <View style={{ gap: 6 }}>
        <Text style={font.label}>State</Text>
        {states.error ? (
          <Banner tone="warn">
            {`Could not load the list of states from ${API_URL}. On a phone, "localhost" is the phone itself: use your computer's Wi-Fi IP address.`}
            <Pressable onPress={() => { states.refetch(); config.refetch(); }}><Text style={{ color: colors.primary, fontWeight: '700', marginTop: 6 }}>Try again</Text></Pressable>
          </Banner>
        ) : null}
        <Chip label={stateName ?? 'Choose your state'} selected={!!stateName} onPress={() => setPickState((v) => !v)} />
        {pickState ? (
          <Row style={{ flexWrap: 'wrap', gap: space.sm }}>
            {states.data?.map((s) => <Chip key={s.code} label={s.name} selected={s.code === f.state_code} onPress={() => { set('state_code')(s.code); setPickState(false); }} />)}
          </Row>
        ) : null}
      </View>

      <Pressable onPress={() => setTerms((t) => !t)} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, backgroundColor: terms ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {terms ? <Text style={{ color: colors.white, fontWeight: '800' }}>✓</Text> : null}
        </View>
        <Body style={{ flex: 1 }}>I confirm I am {minAge} or older and accept the <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`${SITE_URL}/terms`)}>Terms of Use</Text> and <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`${SITE_URL}/privacy`)}>Privacy Policy</Text>.</Body>
      </Pressable>
      {err.accepted_terms?.[0] ? <Text style={{ color: colors.danger, fontSize: 13 }}>{err.accepted_terms[0]}</Text> : null}

      <Button title="Create account" onPress={submit} loading={busy} disabled={!terms || !f.email || !f.password || !f.display_name || !f.gender || !f.date_of_birth} />
    </Screen>
  );
}
