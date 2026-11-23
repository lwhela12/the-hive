import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from '../../components/ui/SafeArea';
import { Image } from 'expo-image';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/hooks/useAuth';
import { usePageSkin } from '../../lib/pageSkin';
import { AppHeader } from '../../components/navigation';
import { SpaceBackdrop } from '../../components/ui/SpaceBackdrop';
import { BounceScrollView } from '../../components/ui/BounceScrollView';
import { SelectedImage } from '../../lib/imagePicker';
import { SelectedFile } from '../../lib/filePicker';
import { uploadMultipleImages, uploadMultipleFiles } from '../../lib/attachmentUpload';
import type { Attachment } from '../../types';
import { consumeFeedbackDraft, validFeedbackCaptureNotice } from '../../lib/feedbackDraft';
import { vintageFeedbackReceipt } from '../../lib/vintageFeedbackReceipt';
import {claimFeedbackAttempt,clearFeedbackAttempt} from '../../lib/vintageFeedbackStorage';
import {
  FEEDBACK_WHERE_OPTIONS,
  feedbackReturnPathForLabel,
  validFeedbackOriginLabel,
  validFeedbackOriginPath,
} from '../../lib/feedbackOrigin';

import { ComposerBar } from '../../components/ui/ComposerBar';
import { ThinkingBee } from '../../components/ui/ThinkingBee';

type Kind = 'bug' | 'idea' | 'confusing' | 'love';
type AnnualPending = {userId:string;communityId:string;body:{kind:Kind;message:string;where_in_app:string|null;attachments:Attachment[];community_id:string;vintage:2027;operation_id:string;platform:string}};

const KINDS: { key: Kind; emoji: string; label: string; prompt: string }[] = [
  {
    key: 'bug',
    emoji: '🐞',
    label: 'Something is broken',
    prompt: 'What did you click, and what happened instead of what you expected?',
  },
  {
    key: 'idea',
    emoji: '💡',
    label: 'I have an idea',
    prompt: 'What would you like the HIVE to be able to do?',
  },
  {
    key: 'confusing',
    emoji: '🤔',
    label: 'This confused me',
    prompt: 'What did you expect to find, and where did you look for it?',
  },
  {
    key: 'love',
    emoji: '💛',
    label: 'I love this bit',
    prompt: 'What worked? Knowing what to keep is as useful as knowing what to fix.',
  },
];

const KIND_BY_KEY = Object.fromEntries(KINDS.map((k) => [k.key, k])) as Record<
  Kind,
  (typeof KINDS)[number]
>;

/**
 * Matches MAX_ATTACHMENTS in the app-feedback edge function. The picker used to
 * allow 5 images AND 5 files while the function silently kept the first 6 of
 * whatever arrived — so attaching five screenshots and three logs filed six of
 * them, dropped the logs, and said "Sent."
 */
const MAX_FEEDBACK_ATTACHMENTS = 6;

/**
 * The places a member can be. Named the way the rail names them, so a report
 * says "Boards" and not "the threads bit" — which matters once there are enough
 * reports to sort.
 */
const WHERE_OPTIONS = FEEDBACK_WHERE_OPTIONS;

export default function AppFeedbackScreen() {
  const { profile, communityId } = useAuth();
  const skin = usePageSkin();
  const router = useRouter();
  const params = useLocalSearchParams<{
    originLabel?: string | string[];
    originPath?: string | string[];
    captureNotice?: string | string[];
  }>();
  const routeOriginLabel = validFeedbackOriginLabel(
    Array.isArray(params.originLabel) ? params.originLabel[0] : params.originLabel
  );
  const originPath = validFeedbackOriginPath(
    Array.isArray(params.originPath) ? params.originPath[0] : params.originPath
  ) ?? feedbackReturnPathForLabel(routeOriginLabel);
  const captureNotice = validFeedbackCaptureNotice(Array.isArray(params.captureNotice)
    ? params.captureNotice[0]
    : params.captureNotice);

  const [kind, setKind] = useState<Kind>('bug');
  const [message, setMessage] = useState('');
  const [whereInApp, setWhereInApp] = useState('');
  const [whereOpen, setWhereOpen] = useState(false);
  const [whereOther, setWhereOther] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlightRef = useRef(false);
  const pendingAnnualRef = useRef<{signature:string;operation:string;attachments:Attachment[]}|null>(null);
  const [result, setResult] = useState<{ ok: boolean; emailed: boolean; text: string } | null>(null);

  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const capturedDraftRef = useRef<ReturnType<typeof consumeFeedbackDraft>>(null);
  const annual = process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027';
  const pendingKey = profile?.id && communityId ? `hive-feedback-pending:2027:${profile.id}:${communityId}` : null;
  const [pendingState,setPendingState] = useState<{key:string;pending:AnnualPending|null;error:boolean}|null>(null);
  useEffect(()=>{let active=true;if(!annual||!pendingKey||!profile?.id||!communityId){setPendingState(null);return()=>{active=false}}
    setPendingState(null);void (async()=>{try{const raw=await AsyncStorage.getItem(pendingKey);let pending:AnnualPending|null=null;if(raw){const value=JSON.parse(raw);if(value?.userId!==profile.id||value?.communityId!==communityId||value?.body?.community_id!==communityId||value?.body?.vintage!==2027||typeof value?.body?.operation_id!=='string'||!Array.isArray(value?.body?.attachments))throw Error('Invalid pending feedback');pending=value}if(active)setPendingState({key:pendingKey,pending,error:false})}catch{if(active)setPendingState({key:pendingKey,pending:null,error:true})}})();return()=>{active=false};
  },[annual,pendingKey,profile?.id,communityId]);


  useEffect(() => {
    const draft = consumeFeedbackDraft();
    capturedDraftRef.current = draft;
    const origin = draft?.originLabel ?? routeOriginLabel;
    if (origin) setWhereInApp(origin);
    if (draft?.screenshot) setSelectedImages([draft.screenshot]);
    return () => {
      capturedDraftRef.current?.dispose?.();
      capturedDraftRef.current = null;
    };
    // The private handoff is intentionally consumed only once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onImagesChange = useCallback((next: SelectedImage[]) => {
    const captured = capturedDraftRef.current;
    if (captured && !next.some((image) => image.uri === captured.screenshot.uri)) {
      captured.dispose?.();
      capturedDraftRef.current = null;
    }
    setSelectedImages(next);
  }, []);

  // The "what was in the box before the mic opened" bookkeeping used to live
  // here, hand-written. It lives in ComposerBar now, through the shared
  // `useDictation` hook, which has been got wrong twice and is right once.

  const hasAttachments = selectedImages.length > 0 || selectedFiles.length > 0;
  const capturedScreenshot = capturedDraftRef.current?.screenshot ?? null;
  const currentPending = pendingState?.key===pendingKey ? pendingState : null;
  const canSend = (message.trim().length > 0 || hasAttachments) && !sending && (!annual || (!!currentPending && !currentPending.error && !currentPending.pending));

  const send = useCallback(async () => {
    if (!canSend || !profile?.id || inFlightRef.current) return;
    inFlightRef.current = true;
    setSending(true);
    setResult(null);
    const uploaded: Attachment[] = [];
    let requestStarted = false;
    let incompleteUpload = false;
    let changedAfterAttempt = false;
    const signature = JSON.stringify([profile.id,communityId,kind,message.trim(),whereInApp.trim(),selectedImages.map(image=>[image.uri,image.fileName,image.fileSize]),selectedFiles.map(file=>[file.uri,file.name,file.size])]);
    try {
      const pending = annual ? pendingAnnualRef.current : null;
      if (pending && pending.signature !== signature) { changedAfterAttempt = true; throw new Error('An earlier feedback attempt is unresolved'); }
      if (pending) uploaded.push(...pending.attachments);
      if (selectedImages.length + selectedFiles.length > MAX_FEEDBACK_ATTACHMENTS) {
        throw new Error('Too many attachments');
      }
      // Uploaded from here, straight into this member's own folder — the same
      // path boards and messages use. The function checks the URLs come back
      // from that folder before it believes them.
      let failedUploads = 0;
      if (!pending && selectedImages.length > 0) {
        const images = await uploadMultipleImages(profile.id, selectedImages);
        uploaded.push(...images.attachments);
        failedUploads += selectedImages.length - images.attachments.length;
      }
      if (!pending && selectedFiles.length > 0) {
        const files = await uploadMultipleFiles(profile.id, selectedFiles);
        uploaded.push(...files.attachments);
        failedUploads += selectedFiles.length - files.attachments.length;
      }

      if (process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027' && failedUploads > 0) {
        incompleteUpload = true;
        throw new Error('Some attachments did not upload');
      }
      if (hasAttachments && uploaded.length === 0) {
        throw new Error('None of the attachments uploaded');
      }

      if (annual && !pendingAnnualRef.current) pendingAnnualRef.current={signature,operation:Crypto.randomUUID(),attachments:[...uploaded]};
      const body = {kind,message:message.trim(),where_in_app:whereInApp.trim() || null,attachments:uploaded,community_id:communityId ?? null,...(annual ? {vintage:2027 as const,operation_id:pendingAnnualRef.current!.operation} : {}),platform:Platform.OS === 'web' ? 'web' : Platform.OS};
      if (annual) {
        if (!pendingKey || !communityId) throw new Error('Annual context unavailable');
        const record:AnnualPending={userId:profile.id,communityId,body:{...body,community_id:communityId,vintage:2027,operation_id:pendingAnnualRef.current!.operation}};
        if (!await claimFeedbackAttempt(pendingKey,record)) {
          const existing=await AsyncStorage.getItem(pendingKey);
          if (existing) setPendingState({key:pendingKey,pending:JSON.parse(existing),error:false});
          throw new Error('Another feedback attempt is pending');
        }
        setPendingState({key:pendingKey,pending:record,error:false});
      }
      requestStarted = true;
      const { data, error } = await supabase.functions.invoke('app-feedback', {body});

      if (error) throw error;
      const annualReceipt = process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027' ? vintageFeedbackReceipt(data) : null;
      if (process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027' && !annualReceipt) throw new Error('Unconfirmed feedback receipt');

      if (annual && pendingKey) { if (!await clearFeedbackAttempt(pendingKey,pendingAnnualRef.current!.operation)) throw Error('A newer feedback attempt is pending'); pendingAnnualRef.current = null; setPendingState({key:pendingKey,pending:null,error:false}); }
      setMessage('');
      setWhereInApp('');
      setWhereOther(false);
      setWhereOpen(false);
      setSelectedImages([]);
      setSelectedFiles([]);
      capturedDraftRef.current?.dispose?.();
      capturedDraftRef.current = null;
      // Told the truth about which half worked. The note is safe either way —
      // the function stores before it emails — so a failed email is a smaller
      // sentence, not an error.
      const missing =
        failedUploads > 0
          ? ` ${failedUploads} attachment${failedUploads === 1 ? '' : 's'} did not upload — worth sending again.`
          : '';
      setResult({
        ok: failedUploads === 0,
        emailed: !!data?.emailed,
        text:
          (annualReceipt?.text ?? (data?.emailed
            ? 'Sent! It landed in Nat’s inbox.'
            : 'Saved safely. The email hit a snag, so the HIVE team can recover your note.')) + missing,
      });
    } catch (error: any) {
      // The function stores before it emails. A network error is therefore
      // ambiguous, so never delete uploads here and risk breaking a saved row.
      console.warn('Could not send feedback', error);
      setResult({
        ok: false,
        emailed: false,
        text: process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027'
          ? changedAfterAttempt
            ? 'An earlier attempt may have been saved. Restore the previous note and attachments, then retry it before sending changes.'
            : incompleteUpload
            ? 'Some attachments did not upload. Your note and attachments are still here; please try again.'
            : requestStarted
              ? 'We could not confirm whether your note was saved. Your report is saved on this device for a safe retry.'
              : 'Your note could not be prepared. Your words are still here; please try again.'
          : 'That did not send. Your words are still here — try again in a moment.',
      });
    } finally {
      inFlightRef.current = false;
      setSending(false);
    }
  }, [canSend, kind, message, whereInApp, communityId, profile?.id, selectedImages, selectedFiles, hasAttachments, annual, pendingKey]);
  const retryEarlier = useCallback(async()=>{
    const pending=currentPending?.pending;if(!pending||!pendingKey||sending||inFlightRef.current)return;
    inFlightRef.current=true;setSending(true);setResult(null);
    try{const {data,error}=await supabase.functions.invoke('app-feedback',{body:pending.body});if(error)throw error;const receipt=vintageFeedbackReceipt(data);if(!receipt)throw Error('Unconfirmed feedback receipt');if(!await clearFeedbackAttempt(pendingKey,pending.body.operation_id))throw Error('A newer feedback attempt is pending');pendingAnnualRef.current=null;setPendingState({key:pendingKey,pending:null,error:false});setResult({ok:true,emailed:receipt.emailed,text:`${receipt.text} Your current draft remains here.`});}
    catch{setResult({ok:false,emailed:false,text:'We could not confirm the earlier report. It is still saved on this device for another retry.'});}
    finally{inFlightRef.current=false;setSending(false)}
  },[currentPending,pendingKey,sending]);


  const active = KIND_BY_KEY[kind];

  const styles = useMemo(
    () => ({
      panel: {
        backgroundColor: skin.card,
        borderColor: skin.border,
        borderWidth: 1,
        borderRadius: 16,
        padding: 18,
      } as const,
      field: {
        backgroundColor: skin.field,
        borderColor: skin.border,
        borderWidth: 1,
        borderRadius: 12,
        padding: 12,
        color: skin.ink,
        fontFamily: 'Lato_400Regular',
        fontSize: 15,
      } as const,
      caption: {
        fontFamily: 'Lato_700Bold',
        fontSize: 13,
        letterSpacing: 0.4,
        textTransform: 'uppercase',
        color: skin.inkSoft,
      } as const,
    }),
    [skin]
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: skin.page }} edges={['bottom']}>
      <SpaceBackdrop />
      <AppHeader
        title="App Feedback"
        onBackPress={originPath ? () => router.replace(originPath as never) : undefined}
      />
      <BounceScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 48, maxWidth: 760, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        <Text
          style={{
            fontFamily: 'Lato_400Regular',
            fontSize: 15,
            lineHeight: 22,
            color: skin.inkBody,
            marginBottom: 18,
          }}
        >
          Send a note or marked-up screenshot straight to Nat’s inbox. Shipped fixes appear in What’s New. 📸
        </Text>

        <View style={styles.panel}>
            <Text style={{ ...styles.caption, marginBottom: 10 }}>What kind of thing is it?</Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
              {KINDS.map((option) => {
                const selected = option.key === kind;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => setKind(option.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 7,
                      borderRadius: 999,
                      borderWidth: 1,
                      paddingHorizontal: 14,
                      paddingVertical: 9,
                      borderColor: selected ? skin.gold : skin.border,
                      backgroundColor: selected
                        ? skin.dark
                          ? 'rgba(224,190,118,0.16)'
                          : '#fdf3dc'
                        : pressed
                          ? skin.cardPressed
                          : 'transparent',
                    })}
                  >
                    <Text style={{ fontSize: 15 }}>{option.emoji}</Text>
                    <Text
                      style={{
                        fontFamily: selected ? 'Lato_700Bold' : 'Lato_400Regular',
                        fontSize: 14,
                        color: selected ? skin.ink : skin.inkBody,
                      }}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={{ ...styles.caption, marginBottom: 8 }}>
              Where in the app? <Text style={{ textTransform: 'none', letterSpacing: 0 }}>(optional)</Text>
            </Text>
            {/* Second, not last (Nat 2026-08-05: "I think these 2 could be
                swapped... start with what kind is it, thats good, then go to
                where (optional) & then what").

                It used to sit under the big box, and that was asking for the
                easy fact after the hard one. Picking a place is a two-second tap
                that narrows what you are about to write; being asked for it
                afterwards is filing you have already finished in your head, so
                it got skipped.

                A list rather than a blank box (Nat 2026-08-04: "i think this
                should be a drop down").

                Free text was a deliberate choice on 08-03 — "asking somebody to
                pick their route out of a menu is asking them to do our filing" —
                and it was wrong for a reason the empty field makes obvious: the
                page names are OURS. Somebody who calls Boards "the threads bit"
                writes that, and now two reports about one screen do not look
                alike. A list of the actual page names asks for recognition
                instead of recall, which is the easier half of remembering.

                "Somewhere else" keeps the escape hatch, because the bug is
                often in the gap between two pages. */}
            <Pressable
              onPress={() => setWhereOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Choose where in the app"
              style={[styles.field, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
            >
              <Text
                style={{
                  fontFamily: 'Lato_400Regular',
                  fontSize: 15,
                  color: whereInApp ? skin.ink : skin.inkFaint,
                  flex: 1,
                }}
                numberOfLines={1}
              >
                {whereInApp || 'Pick a place…'}
              </Text>
              <Text style={{ color: skin.inkSoft, fontSize: 12, marginLeft: 8 }}>{whereOpen ? '▲' : '▼'}</Text>
            </Pressable>

            {whereOpen ? (
              <View
                style={{
                  marginTop: 6,
                  borderWidth: 1,
                  borderColor: skin.border,
                  borderRadius: 12,
                  backgroundColor: skin.card,
                  overflow: 'hidden',
                }}
              >
                {WHERE_OPTIONS.map((place, index) => (
                  <Pressable
                    key={place}
                    onPress={() => {
                      setWhereInApp(place === 'Somewhere else' ? '' : place);
                      setWhereOpen(false);
                      setWhereOther(place === 'Somewhere else');
                    }}
                    style={({ pressed }) => ({
                      paddingHorizontal: 14,
                      paddingVertical: 11,
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: skin.border,
                      backgroundColor: pressed ? skin.cardPressed : 'transparent',
                    })}
                  >
                    <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 15, color: skin.inkBody }}>
                      {place}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {whereOther ? (
              /* Naming a place in your own words is words, so it gets the mic —
                 this is the escape hatch for the bug that lives in the gap
                 between two pages, and describing that out loud is easier than
                 typing it. 300 is the edge function's own limit. */
              <ComposerBar
                variant="form"
                containerClassName="mt-2"
                value={whereInApp}
                onChangeText={setWhereInApp}
                multiline={false}
                maxLength={300}
                placeholder="Where were you?"
                submitOnEnterKey={false}
              />
            ) : null}

            {/* The question belongs to the KIND, and it is deliberately the last
                thing you read before the box it is asking about — the chips are
                two blocks up now, so this has to stand on its own as a question
                rather than as a caption hanging off the chip you just pressed.
                Each one already does: every prompt names what to write, not what
                you picked. */}
            <Text
              style={{
                fontFamily: 'LibreBaskerville_400Regular',
                fontSize: 18,
                lineHeight: 26,
                color: skin.ink,
                marginTop: 22,
                marginBottom: 10,
              }}
            >
              {active.prompt}
            </Text>

            {capturedScreenshot ? (
              <View style={{ borderWidth: 1, borderColor: skin.border, borderRadius: 14, padding: 10, marginBottom: 12 }}>
                <Text style={{ ...styles.caption, marginBottom: 8 }}>Screenshot to include</Text>
                <Image
                  source={{ uri: capturedScreenshot.uri }}
                  style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 10, backgroundColor: skin.field }}
                  contentFit="contain"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove captured screenshot"
                  onPress={() => onImagesChange(selectedImages.filter((image) => image.uri !== capturedScreenshot.uri))}
                  style={{ alignSelf: 'flex-start', marginTop: 9, paddingVertical: 7, paddingHorizontal: 10 }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', color: skin.gold }}>Remove screenshot</Text>
                </Pressable>
              </View>
            ) : captureNotice ? (
              <View style={{ borderWidth: 1, borderColor: skin.border, borderRadius: 12, padding: 11, marginBottom: 12 }}>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, lineHeight: 19, color: skin.inkBody }}>
                  {captureNotice === 'unsupported'
                    ? 'This device cannot capture the app screen here. You can still add a screenshot with the clip below.'
                    : captureNotice === 'declined'
                      ? 'No screen was shared. Nothing was captured; you can still add a screenshot with the clip below.'
                      : 'The screenshot could not be made. Nothing was captured; you can still add one with the clip below.'}
                </Text>
              </View>
            ) : null}

            {/* The whole report, in one box: the words, the clip and the mic,
                all inside the same border. It used to be a bare field with the
                clip and the mic on a strip underneath, which is the wrong axis
                — both are things you do TO the report you are writing.
                ComposerBar also draws the previews and takes a file dropped
                anywhere on the page. */}
            <ComposerBar
              variant="form"
              value={message}
              onChangeText={setMessage}
              minHeight={150}
              // 4000 is what the app-feedback edge function accepts. Raising it
              // here would only let somebody write a report the server refuses.
              maxLength={4000}
              placeholder="Say it however it comes out. Nothing here has to be tidy."
              // Enter makes a new paragraph. A bug report is several sentences
              // and "Send it" is right below.
              submitOnEnterKey={false}
              submitting={sending}
              attachments="compact"
              selectedImages={selectedImages}
              onImagesChange={onImagesChange}
              selectedFiles={selectedFiles}
              onFilesChange={setSelectedFiles}
              maxImages={MAX_FEEDBACK_ATTACHMENTS}
              maxFiles={MAX_FEEDBACK_ATTACHMENTS}
              maxAttachments={MAX_FEEDBACK_ATTACHMENTS}
              captureDocumentDrops
            />
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: skin.inkFaint, marginTop: 8 }}>
              Add a screenshot, or talk instead of typing
            </Text>

            {annual && currentPending?.pending && <View style={{marginTop:20,gap:8}}><Text accessibilityRole="alert" style={{color:skin.inkBody}}>An earlier report needs confirmation before sending another.</Text><Pressable accessibilityRole="button" disabled={sending} onPress={()=>void retryEarlier()} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:skin.gold}}>Retry earlier report</Text></Pressable></View>}
            {annual && currentPending?.error && <Text accessibilityRole="alert" style={{marginTop:20,color:skin.inkBody}}>Could not open the saved feedback attempt on this device.</Text>}
            <Pressable
              onPress={send}
              disabled={!canSend}
              accessibilityRole="button"
              style={({ pressed }) => ({
                marginTop: 22,
                borderRadius: 999,
                paddingVertical: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: canSend ? skin.gold : skin.border,
                opacity: pressed && canSend ? 0.86 : 1,
              })}
            >
              {sending ? (
                <ThinkingBee />
              ) : (
                <Text
                  style={{
                    fontFamily: 'Lato_700Bold',
                    fontSize: 15,
                    color: canSend ? (skin.dark ? '#07080F' : '#fffdf5') : skin.inkFaint,
                  }}
                >
                  Send it
                </Text>
              )}
            </Pressable>

            {result ? (
              <Text
                style={{
                  fontFamily: 'Lato_400Regular',
                  fontSize: 14,
                  lineHeight: 21,
                  marginTop: 14,
                  textAlign: 'center',
                  color: result.ok ? skin.inkBody : '#c0523f',
                }}
              >
                {result.text}
              </Text>
            ) : null}
        </View>
      </BounceScrollView>
    </SafeAreaView>
  );
}
