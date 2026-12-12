import { memberUrl } from '../lib/studioMount';
import { insideStudio, tellStudio } from '../lib/studioWorkspace';
import { sanitizeReturnTo } from '../lib/authReturnTo';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { markAppArrived } from '../components/ui/ThinkingBee';

export default function HiveSsoHandoffScreen() {
  const [status, setStatus] = useState<'working' | 'error'>('working');
  const [message, setMessage] = useState('Opening HIVE…');
  const startedRef = useRef(false);

  useEffect(() => {
    markAppArrived();
    if (Platform.OS !== 'web' || typeof window === 'undefined' || startedRef.current) return;
    startedRef.current = true;

    const run = async () => {
      let token = '';
      try {
        const hash = window.location.hash || '';
        const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
        token = (params.get('t') || '').trim();
        if (hash) {
          window.history.replaceState(window.history.state, '', memberUrl('/sso'));
        }
      } catch {
        token = '';
      }

      if (!token) {
        if (insideStudio) return tellStudio('login');
        router.replace({ pathname: '/(auth)/login', params: { returnTo: '/branches' } });
        return;
      }

      try {
        const res = await fetch(memberUrl('/api/sso/exchange'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ token }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          access_token?: string;
          refresh_token?: string;
          email?: string;
          returnTo?: string;
          error?: string;
        };

        if (!res.ok || !data.ok || !data.access_token || !data.refresh_token) {
          setStatus('error');
          setMessage(data.error || 'That Studio handoff expired. Please sign in directly.');
          return;
        }

        // Conflicting-identity guard: clear any different active local session first
        const current = await supabase.auth.getSession();
        const activeEmail = current.data.session?.user?.email?.toLowerCase();
        if (activeEmail && data.email && activeEmail !== data.email.toLowerCase()) {
          await supabase.auth.signOut({ scope: 'local' });
        }

        const { error: setErr } = await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
        if (setErr) {
          setStatus('error');
          setMessage('Could not finish HIVE sign-in automatically. Please sign in below.');
          return;
        }

        const safeReturnTo = sanitizeReturnTo(data.returnTo) || '/branches';
        if (insideStudio) router.replace((safeReturnTo === '/branches' ? '/hive' : safeReturnTo) as never);
        else window.location.replace(memberUrl(safeReturnTo));
      } catch {
        setStatus('error');
        setMessage('Connection interrupted during handoff. Please sign in directly.');
      }
    };

    void run();
  }, []);

  useEffect(() => {
    if (status === 'error') tellStudio('auth-error');
  }, [status]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#090d1e',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: 420,
          backgroundColor: '#111834',
          borderWidth: 1,
          borderColor: 'rgba(226,193,137,0.32)',
          borderRadius: 20,
          padding: 28,
          alignItems: 'center',
        }}
      >
        <Text style={{ fontSize: 11, letterSpacing: 1.8, color: '#e2c189', fontWeight: '700' }}>
          SAVED YOU A SEAT STUDIOS · HIVE
        </Text>
        <Text style={{ marginTop: 10, fontSize: 22, color: '#fdf9f1', fontWeight: '700', textAlign: 'center' }}>
          {status === 'working' ? 'Entering HIVE…' : 'Sign-in handoff expired'}
        </Text>
        <Text style={{ marginTop: 8, fontSize: 14, color: '#c8d2ea', textAlign: 'center', lineHeight: 20 }}>
          {message}
        </Text>
        {status === 'error' ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Pressable
              onPress={() => router.replace({ pathname: '/(auth)/login', params: { returnTo: '/branches' } })}
              style={{
                backgroundColor: '#c99e49',
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: '#090d1e', fontWeight: '700', fontSize: 14 }}>Sign in to HIVE</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (Platform.OS === 'web' && typeof window !== 'undefined') {
                  window.location.href = 'https://savedyouaseatstudios.com/sun';
                }
              }}
              style={{
                borderWidth: 1,
                borderColor: 'rgba(226,193,137,0.45)',
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: '#f6dcaa', fontWeight: '600', fontSize: 14 }}>Back to Studio</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}
