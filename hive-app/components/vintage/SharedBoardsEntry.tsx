import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { SharedBoards } from './SharedBoards';
import type { VintageArea, VintageBoardKey } from '../../lib/vintageBoards';

/** Resolve the selected HIVE server-side; never infer an area from its name. */
export function SharedBoardsEntry({ vintage, initialBoard, initialPostId, initialReplyId }: { vintage: number; initialBoard?: VintageBoardKey; initialPostId?: string; initialReplyId?: string }) {
  const { communityId, session } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; area: VintageArea | null; failed: boolean } | null>(null);
  const selection = `${session?.user.id ?? ''}:${communityId ?? ''}:${vintage}`;
  useEffect(() => {
    let active = true;
    if (!session?.user || !communityId) { setResult({ key: selection, area: null, failed: false }); return; }
    setResult(null);
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('hive_vintage_selected_area', { p_vintage: vintage, p_community: communityId });
        if (active) setResult({ key: selection, area: data === 'legacy' || data === 'tech' ? data : null, failed: !!error });
      } catch { if (active) setResult({ key: selection, area: null, failed: true }); }
    })();
    return () => { active = false; };
  }, [attempt, communityId, selection, session?.user, vintage]);
  if (!result || result.key !== selection) return <ActivityIndicator accessibilityLabel="Loading boards" />;
  if (!result.area) return <View style={{ padding: 20 }}><Text>{result.failed ? 'Could not open boards.' : 'Boards are not available for this HIVE.'}</Text>{result.failed && <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}><Text>Try again</Text></Pressable>}</View>;
  return <SharedBoards key={selection} vintage={vintage} area={result.area} initialBoard={initialBoard} initialPostId={initialPostId} initialReplyId={initialReplyId} />;
}
