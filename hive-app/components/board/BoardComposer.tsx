import { insideStudio } from '../../lib/studioWorkspace';
import { studioBoardName } from '../../lib/studioViews';
import { hiveDisplayName } from '../../lib/hiveBrand';
import { useAuth } from '../../lib/hooks/useAuth';
import { useState, useEffect, useRef, type ReactNode } from 'react';
import { View, Text, Pressable, Modal, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from '../ui/SafeArea';
import type { BoardCategory, BoardPost, Attachment, Profile } from '../../types';
import { SelectedImage } from '../../lib/imagePicker';
import { SelectedFile } from '../../lib/filePicker';
import { uploadAttachments } from '../../lib/attachmentUpload';
import { useMentionableMembers, useMentionReach } from '../../lib/hooks/useMentionableMembers';
import { useWebAttachmentDropZone } from '../../lib/hooks/useWebAttachmentDropZone';
import { getStoredItem, removeStoredItem, setStoredItem } from '../../lib/webStorage';
import { AttachmentPicker } from '../ui/AttachmentPicker';
import { ComposerBar } from '../ui/ComposerBar';
import { usePageSkin } from '../../lib/pageSkin';
import { BounceScrollView } from '../ui/BounceScrollView';

const TITLE_MAX_LENGTH = 150;

interface BoardComposerProps {
  visible: boolean;
  category: BoardCategory | null;
  userId: string;
  onClose: () => void;
  onSubmit: (title: string, content: string, attachments?: Attachment[]) => Promise<boolean>;
  existingPost?: BoardPost | null; // For edit mode
  /** A member-readable starter post can open a new thread with its format already in place. */
  prefill?: { title?: string; content: string } | null;
  draftStorageKey?: string | null;
  mentionableMembers?: Pick<Profile, 'id' | 'name'>[];
  managementActions?: ReactNode;
}

export function BoardComposer({
  visible,
  category,
  userId,
  onClose,
  onSubmit,
  existingPost,
  prefill,
  draftStorageKey,
  mentionableMembers = [],
  managementActions,
}: BoardComposerProps) {
  const { community } = useAuth();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const submittingRef = useRef(false);
  const { members: activeMentionableMembers, loading: mentionMembersLoading } = useMentionableMembers(
    category?.community_id,
    mentionableMembers
  );
  // "@all"/"@everyone" always mean HIVE-Wide now (lib/mentions.ts) — what the
  // board's own reach decides is whether that row is tappable. A thread on a
  // HIVE-only board still offers "Everyone HIVE-Wide", just greyed out, since
  // this board has not been set to travel that far.
  const mentionReach = useMentionReach({ reach: category?.reach });

  const isEditMode = !!existingPost;

  // Pre-fill fields when editing
  useEffect(() => {
    if (visible && draftStorageKey) {
      const savedDraft = getStoredItem(draftStorageKey);
      if (savedDraft) {
        try {
          const draft = JSON.parse(savedDraft) as { title?: string; content?: string };
          setTitle(draft.title || '');
          setContent(draft.content || '');
          return;
        } catch {
          removeStoredItem(draftStorageKey);
        }
      }
    }

    if (visible && existingPost) {
      setTitle(existingPost.title);
      setContent(existingPost.content);
      // Note: existing attachments are shown but not editable for simplicity
    } else if (visible && prefill) {
      setTitle(prefill.title || '');
      setContent(prefill.content);
    } else if (!visible) {
      // Reset when modal closes
      setTitle('');
      setContent('');
      setSelectedImages([]);
      setSelectedFiles([]);
    }
  }, [visible, existingPost, prefill, draftStorageKey]);

  useEffect(() => {
    if (!visible || !draftStorageKey) return;

    setStoredItem(draftStorageKey, JSON.stringify({ title, content }));
  }, [visible, draftStorageKey, title, content]);

  const handleSubmit = async () => {
    if (!title.trim() || !content.trim() || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      // Upload attachments first if any are selected
      let attachments: Attachment[] | undefined;
      if (selectedImages.length > 0 || selectedFiles.length > 0) {
        setUploadStatus('Uploading attachments...');
        const outcome = await uploadAttachments({
          userId,
          images: selectedImages,
          files: selectedFiles,
          onProgress: (progress) => {
            setUploadStatus(`Uploading ${progress.current}/${progress.total}...`);
          },
        });
        setUploadStatus('');

        // Every attachment failed. `uploadAttachments` has already said so, and
        // stopping here keeps the title, the words and the pictures in the
        // composer instead of posting without the thing the post is about.
        if (!outcome.readyToSend) return;
        attachments = outcome.attachments;
      }

      const didPost = await onSubmit(title.trim(), content.trim(), attachments);
      if (didPost) {
        setTitle('');
        setContent('');
        setSelectedImages([]);
        setSelectedFiles([]);
        if (draftStorageKey) {
          removeStoredItem(draftStorageKey);
        }
        onClose();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      setUploadStatus('');
    }
  };

  const handleClose = () => {
    setTitle('');
    setContent('');
    setSelectedImages([]);
    setSelectedFiles([]);
    if (draftStorageKey) {
      removeStoredItem(draftStorageKey);
    }
    onClose();
  };

  const isValid = title.trim().length > 0 && content.trim().length > 0;

  // Nat, 2026-08-08, editing a HIVE-Wide thread from HIVE-Wide: fixed cream
  // read as "you're in OG HIVE now" — this panel used to always wear the
  // light look no matter where it was opened from. It follows the page
  // you're actually standing on instead, the same skin every other screen
  // here uses.
  const skin = usePageSkin();

  const { dragDropProps, isDragActive } = useWebAttachmentDropZone({
    selectedImages,
    selectedFiles,
    onImagesChange: setSelectedImages,
    onFilesChange: setSelectedFiles,
    captureDocumentDrops: visible,
    disabled: submitting || !visible,
  });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: skin.page }} edges={['top']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          {/* Header */}
          <View
            className="flex-row items-center justify-between px-4 py-3 border-b"
            style={{ backgroundColor: skin.card, borderBottomColor: skin.border }}
          >
            <Pressable onPress={handleClose}>
              <Text style={{ fontFamily: 'Lato_400Regular', color: skin.ink }}>
                Cancel
              </Text>
            </Pressable>
            <Text style={{ fontFamily: 'Lato_700Bold', color: skin.ink }} className="text-lg">
              {isEditMode ? 'Edit Thread' : 'New Thread'}
            </Text>
            <Pressable
              onPress={handleSubmit}
              disabled={!isValid || submitting}
              className="px-4 py-2 rounded-lg"
              style={{ backgroundColor: isValid && !submitting ? skin.gold : skin.card }}
            >
              <Text
                style={{
                  fontFamily: 'Lato_700Bold',
                  color: isValid && !submitting ? '#fffdf5' : skin.inkFaint,
                }}
              >
                {uploadStatus || (submitting ? (isEditMode ? 'Saving...' : 'Posting...') : (isEditMode ? 'Save' : 'Post'))}
              </Text>
            </Pressable>
          </View>

          <BounceScrollView className="flex-1 p-4">
            {/* Category badge */}
            {category && (
              <View className="flex-row flex-wrap items-center mb-4">
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: skin.inkSoft }}>
                  {insideStudio ? (isEditMode ? 'Editing in' : 'Posting to') : isEditMode ? 'Editing in:' : 'Posting to:'}
                </Text>
                <View
                  className="ml-2 px-3 py-1 rounded-full"
                  style={{ backgroundColor: skin.dark ? 'rgba(224,190,118,0.12)' : 'rgba(189,147,72,0.10)' }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: skin.gold }}>
                    {insideStudio ? (studioBoardName(category.name) ?? category.name) : category.name}
                  </Text>
                </View>
                {insideStudio && <Text style={{ width: '100%', fontFamily: 'Lato_700Bold', fontSize: 15, color: skin.ink, marginTop: 10 }}>
                  {category.reach === 'all_hives' ? 'Visible to both branches' : 'Visible to ' + hiveDisplayName(community?.name) + ' only'}
                </Text>}
              </View>
            )}

            {isEditMode && managementActions && (
              <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
                {managementActions}
              </View>
            )}

            {/* Title. One line, mic inside the box — you cannot attach a
                photograph to a title, so there is no clip on this one. */}
            <ComposerBar
              variant="form"
              containerClassName="mb-4"
              label="Title"
              value={title}
              onChangeText={setTitle}
              placeholder="Give this thread a title..."
              multiline={false}
              maxLength={TITLE_MAX_LENGTH}
              onSubmit={handleSubmit}
              canSubmit={isValid}
              submitting={submitting}
            />

            {/* The post itself. */}
            <ComposerBar
              variant="form"
              containerClassName="mb-4"
              label="Content"
              value={content}
              onChangeText={setContent}
              placeholder="What would you like to share?"
              minHeight={200}
              onSubmit={handleSubmit}
              canSubmit={isValid}
              submitting={submitting}
              mentionMembers={activeMentionableMembers}
              mentionsLoading={mentionMembersLoading}
              mentionReach={mentionReach}
              currentUserId={userId}
            />

            {/* Attachments */}
            <View
              className="mb-4 rounded-2xl border p-3"
              style={{
                borderColor: isDragActive ? skin.gold : 'transparent',
                backgroundColor: isDragActive
                  ? (skin.dark ? 'rgba(224,190,118,0.12)' : 'rgba(189,147,72,0.10)')
                  : 'transparent',
              }}
              {...dragDropProps}
            >
              <Text style={{ fontFamily: 'Lato_700Bold', color: skin.ink }} className="mb-2">
                Attachments
              </Text>
              {isDragActive && (
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: skin.gold }} className="mb-2">
                  Drop photos, videos, or files to attach
                </Text>
              )}
              <AttachmentPicker
                selectedImages={selectedImages}
                onImagesChange={setSelectedImages}
                selectedFiles={selectedFiles}
                onFilesChange={setSelectedFiles}
                disabled={submitting}
              />
            </View>
          </BounceScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
