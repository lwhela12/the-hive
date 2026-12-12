import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchStudioEthos, type StudioPrinciple } from '../studioEthos';

// An agreement is scoped to the invitation and the words actually shown.
// No old board post or bundled text can stand in for the Studio document.
export function useInviteEthos(inviteId?: string) {
  const [loaded, setLoaded] = useState<{ id: string; entries: StudioPrinciple[] } | null>(null);
  const [agreement, setAgreement] = useState<typeof loaded>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!inviteId) {
      setLoaded(null);
      setAgreement(null);
      setFailed(false);
      return;
    }
    const id = inviteId;
    let active = true;
    let pending = false;
    async function refresh() {
      if (pending || (AppState.currentState && AppState.currentState !== 'active')) return;
      pending = true;
      try {
        const entries = await fetchStudioEthos();
        if (!active) return;
        setLoaded(current => current?.id === id && JSON.stringify(current.entries) === JSON.stringify(entries)
          ? current : { id, entries });
        setFailed(false);
      } catch {
        if (active) {
          setFailed(true);
          setAgreement(null);
          setLoaded(null);
        }
      } finally {
        pending = false;
      }
    }
    void refresh();
    const wake = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    const timer = setInterval(refresh, 60000);
    return () => { active = false; wake.remove(); clearInterval(timer); };
  }, [inviteId, attempt]);

  const ready = !!loaded && loaded.id === inviteId;
  const agreed = ready && loaded === agreement;
  return {
    entries: ready ? loaded.entries : null,
    changed: ready && agreement?.id === inviteId && !agreed && !!agreement,
    failed,
    agreed,
    toggle() { if (ready) setAgreement(agreed ? null : loaded); },
    retry() { setFailed(false); setAttempt(value => value + 1); },
  };
}
