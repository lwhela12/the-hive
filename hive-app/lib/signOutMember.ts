import { supabase } from './supabase';
import { STUDIO_BASE } from './studioMount';
import { showAlert } from './showAlert';

export async function signOutMember() {
  const results = await Promise.allSettled([
    supabase.auth.signOut({ scope: 'local' }).then(({ error }) => { if (error) throw error; }),
    STUDIO_BASE ? fetch('/api/auth/signout', { method: 'POST' }).then(response => {
      if (!response.ok) throw Error('Studio sign-out failed');
    }) : Promise.resolve(),
  ]);
  if (results.some(result => result.status === 'rejected')) {
    showAlert('Sign-out incomplete', 'Please check your connection and sign out again.');
  }
}
