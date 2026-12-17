import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_MODEL_ID,
  getModelsWithStatus,
  getProviderStatuses,
  type ModelWithStatus,
  type ModuleId,
  type ProviderStatus,
} from './shared/models';
import { summarizeUsageRecords } from './shared/usage';
import { getUtcDateKey, sanitizeConversationTitle, type ModulePromptOptions } from './shared/validation';
import { AdminDashboard } from './components/AdminDashboard';
import { ChatWorkspace, type AttachedMedia } from './components/ChatWorkspace';
import { CodingLab } from './components/CodingLab';
import { CreativeStudio } from './components/CreativeStudio';
import { DashboardHome } from './components/DashboardHome';
import {
  DashboardShell,
  type NotificationItem,
  type WorkspaceTab,
} from './components/DashboardShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { SettingsAndProfile } from './components/SettingsAndProfile';
import { SignInScreen } from './components/SignInScreen';
import { SmartTools } from './components/SmartTools';
import { SplashScreen } from './components/SplashScreen';
import { StudioModules, type StudioModuleType } from './components/StudioModules';
import { ToolsHub } from './components/ToolsHub';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { fetchProviderCatalog, streamAIResponse } from './lib/aiClient';
import {
  createClientId,
  createConversationDoc,
  createFavoritePromptDoc,
  createMessageDoc,
  createNoteDoc,
  createUsageRecordDoc,
  deleteConversationWithMessages,
  deleteFavoritePromptDoc,
  deleteNoteDoc,
  fetchConversationMessages,
  fetchFavoritePrompts,
  fetchUsageRecords,
  fetchUserNotes,
  logClientErrorDoc,
  subscribeConversations,
  updateConversationMeta,
  type ConversationRecord,
  type FavoritePromptRecord,
  type MessageRecord,
  type SmartNoteRecord,
  type UsageLogRecord,
} from './lib/firestoreService';
import { getBcp47Lang, speakText } from './lib/speech';

function WorkspaceApp() {
  const {
    authReady,
    user,
    profile,
    settings,
    isAdmin,
    previewMode,
    loadingAuth,
    authError,
    signInWithGoogle,
    signOutUser,
    updateSettings,
    clearAuthError,
  } = useAuth();

  const isOnline = useOnlineStatus();

  const [providers, setProviders] = useState<ProviderStatus[]>(() => getProviderStatuses({}));
  const [models, setModels] = useState<ModelWithStatus[]>(() => getModelsWithStatus({}));
  const [disabledModules, setDisabledModules] = useState<string[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>(DEFAULT_MODEL_ID);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [studioOutput, setStudioOutput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [prefillChatPrompt, setPrefillChatPrompt] = useState<string | null>(null);

  const [usageRecords, setUsageRecords] = useState<UsageLogRecord[]>([]);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [notes, setNotes] = useState<SmartNoteRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoritePromptRecord[]>([]);
  const [deletingConvIds, setDeletingConvIds] = useState<string[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const deletingConvRef = useRef<Set<string>>(new Set());

  const refreshCatalog = useCallback(async () => {
    try {
      const catalog = await fetchProviderCatalog();
      setProviders(catalog.providers);
      setModels(catalog.models);
      setDisabledModules(catalog.config?.disabledModules || []);
    } catch {
      // Keep safe defaults
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Sync default model from user settings if configured
  useEffect(() => {
    const match = models.find((m) => m.id === settings.defaultModel && m.configured);
    if (match) {
      setSelectedModelId(match.id);
    } else {
      const firstConfigured = models.find((m) => m.configured);
      if (firstConfigured) setSelectedModelId(firstConfigured.id);
    }
  }, [settings.defaultModel, models]);

  // Subscribe to user's Firestore conversations & load Smart Tools data when authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
      setUsageRecords([]);
      setNotes([]);
      setFavorites([]);
      return;
    }

    const unsubscribe = subscribeConversations(
      user.uid,
      (items) => setConversations(items),
      (err) => setChatError(err.message)
    );

    fetchUsageRecords(user.uid).then(setUsageRecords).catch(() => {});
    fetchUserNotes(user.uid).then(setNotes).catch(() => {});
    fetchFavoritePrompts(user.uid).then(setFavorites).catch(() => {});

    return unsubscribe;
  }, [authReady, user]);

  // Refresh usage records when Settings tab is opened
  useEffect(() => {
    if (!authReady || !user || activeTab !== 'settings') return;
    setLoadingUsage(true);
    fetchUsageRecords(user.uid)
      .then(setUsageRecords)
      .catch((err) => {
        setChatError(err instanceof Error ? err.message : 'Failed to load usage analytics.');
      })
      .finally(() => setLoadingUsage(false));
  }, [authReady, user, activeTab]);

  const activeModel =
    models.find((m) => m.id === selectedModelId && m.configured) ||
    models.find((m) => m.configured) ||
    models[0];
  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  const notifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = [];
    if (!isOnline) {
      list.push({
        id: 'offline',
        title: 'Offline Mode Active',
        detail: 'Cached workspace & offline Smart Tools remain available until reconnected.',
        tone: 'warning',
      });
    }
    const primaryProvider = providers.find((p) => p.id === 'gemini');
    if (primaryProvider && !primaryProvider.configured) {
      list.push({
        id: 'providers',
        title: 'Primary Gemini Provider Unconfigured',
        detail: primaryProvider.reason || 'Configure GEMINI_API_KEY on the server.',
        tone: 'warning',
      });
    }
    const summary = summarizeUsageRecords(usageRecords, getUtcDateKey());
    if (summary.todayTokens >= settings.dailyTokenLimit * 0.8) {
      list.push({
        id: 'quota',
        title: 'Daily Token Usage High',
        detail: `You have used ${summary.todayTokens.toLocaleString()} of ${settings.dailyTokenLimit.toLocaleString()} tokens today.`,
        tone: 'warning',
      });
    }
    if (chatError) {
      list.push({
        id: 'error',
        title: 'Recent Workspace Alert',
        detail: chatError,
        tone: 'error',
      });
    }
    return list;
  }, [isOnline, providers, usageRecords, settings.dailyTokenLimit, chatError]);

  const handleSelectConversation = useCallback(
    async (conv: ConversationRecord) => {
      if (!user) return;
      setActiveConversationId(conv.id);
      const targetTab: WorkspaceTab =
        conv.module === 'summarizer' ? 'smart-tools' : conv.module;
      setActiveTab(targetTab);
      setChatError(null);
      setLoadingMessages(true);
      try {
        const msgs = await fetchConversationMessages(user.uid, conv.id);
        setMessages(msgs);
        if (conv.module !== 'chat') {
          const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant');
          setStudioOutput(lastAssistant?.content || '');
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to load conversation messages.');
      } finally {
        setLoadingMessages(false);
      }
    },
    [user]
  );

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamingText('');
    setStudioOutput('');
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
    setActiveTab('chat');
  }, []);

  const handleDeleteConversation = useCallback(
    async (conversationId: string) => {
      if (!user) return;
      if (deletingConvRef.current.has(conversationId)) return;
      deletingConvRef.current.add(conversationId);
      setDeletingConvIds((prev) => (prev.includes(conversationId) ? prev : [...prev, conversationId]));
      try {
        await deleteConversationWithMessages(user.uid, conversationId);
        if (activeConversationId === conversationId) {
          setActiveConversationId(null);
          setMessages([]);
          setStudioOutput('');
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to delete conversation.');
      } finally {
        deletingConvRef.current.delete(conversationId);
        setDeletingConvIds((prev) => prev.filter((id) => id !== conversationId));
      }
    },
    [user, activeConversationId]
  );

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const runStreamingTurn = useCallback(
    async (params: {
      module: ModuleId;
      prompt: string;
      attachment?: AttachedMedia;
      options?: ModulePromptOptions;
      historyForApi: Array<{ role: 'user' | 'assistant'; content: string }>;
      reuseExistingChat?: boolean;
    }) => {
      if (!user) {
        setChatError('Please sign in with Google to send prompts to the AI assistant.');
        return;
      }

      if (!activeModel?.configured) {
        setChatError(activeModel?.disabledReason || 'Selected AI model is not configured on the server.');
        return;
      }

      setChatError(null);
      setIsStreaming(true);
      if (params.module === 'chat') {
        setStreamingText('');
      } else {
        setStudioOutput('');
      }

      let convId = activeConversationId;
      const isNewConversation = !convId || params.module !== 'chat';
      if (isNewConversation) {
        convId = createClientId('conv');
        await createConversationDoc({
          id: convId,
          userId: user.uid,
          title: sanitizeConversationTitle(params.prompt),
          module: params.module,
          provider: activeModel.provider,
          model: activeModel.id,
        });
        setActiveConversationId(convId);
      }

      let baseSequence = isNewConversation ? 0 : messages.length;
      let latestUserMsg: MessageRecord | null = null;

      if (!params.reuseExistingChat) {
        latestUserMsg = await createMessageDoc({
          id: createClientId('msg'),
          conversationId: convId!,
          userId: user.uid,
          role: 'user',
          content: params.prompt,
          provider: activeModel.provider,
          model: activeModel.id,
          hasImage: Boolean(params.attachment),
          imageMimeType: params.attachment?.mimeType || '',
          attachmentName: params.attachment?.fileName || '',
          sequence: baseSequence,
          tokensUsed: 0,
        });

        if (params.module === 'chat') {
          setMessages((prev) => [...prev, latestUserMsg!]);
        }
        baseSequence += 1;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await streamAIResponse({
          user,
          modelId: activeModel.id,
          module: params.module,
          prompt: params.prompt,
          history: params.historyForApi,
          image: params.attachment
            ? {
                kind: params.attachment.kind,
                mimeType: params.attachment.mimeType,
                base64Data: params.attachment.base64Data,
                fileName: params.attachment.fileName,
              }
            : undefined,
          options: params.options,
          dailyTokenLimit: settings.dailyTokenLimit,
          signal: controller.signal,
          onDelta: (chunk) => {
            if (params.module === 'chat') {
              setStreamingText((prev) => prev + chunk);
            } else {
              setStudioOutput((prev) => prev + chunk);
            }
          },
        });

        const assistantContent = result.fullText.trim() || 'No output returned.';
        const assistantMsg = await createMessageDoc({
          id: createClientId('msg'),
          conversationId: convId!,
          userId: user.uid,
          role: 'assistant',
          content: assistantContent,
          provider: result.provider,
          model: result.modelId,
          hasImage: false,
          imageMimeType: '',
          attachmentName: '',
          sequence: baseSequence,
          tokensUsed: result.totalTokens,
        });

        if (params.module === 'chat') {
          setMessages((prev) => [...prev, assistantMsg]);
          setStreamingText('');
        } else if (latestUserMsg) {
          setMessages([latestUserMsg, assistantMsg]);
        }

        await updateConversationMeta({
          conversationId: convId!,
          provider: result.provider,
          model: result.modelId,
          messageCount: baseSequence + 1,
          lastMessagePreview: assistantContent,
        });

        const usageRow = await createUsageRecordDoc({
          userId: user.uid,
          module: params.module,
          provider: result.provider,
          model: result.modelId,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens: result.totalTokens,
          estimatedCostUsd: result.estimatedCostUsd,
          dateKey: result.dateKey,
        });
        setUsageRecords((prev) => [usageRow, ...prev]);

        if (settings.ttsAutoSpeak) {
          speakText(
            assistantContent,
            settings.ttsRate,
            () => {},
            undefined,
            getBcp47Lang(settings.uiLanguage)
          );
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          const msg = err instanceof Error ? err.message : 'Streaming failed.';
          setChatError(msg);
          void logClientErrorDoc({
            userId: user.uid,
            source: params.module,
            code: 'STREAM_ERROR',
            message: msg,
          });
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [
      user,
      activeModel,
      activeConversationId,
      messages.length,
      settings.dailyTokenLimit,
      settings.ttsAutoSpeak,
      settings.ttsRate,
      settings.uiLanguage,
    ]
  );

  const handleChatSend = useCallback(
    async (prompt: string, attachment?: AttachedMedia) => {
      const historyForApi = messages.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      await runStreamingTurn({
        module: 'chat',
        prompt,
        attachment,
        historyForApi,
      });
    },
    [messages, runStreamingTurn]
  );

  const handleRegenerateLast = useCallback(async () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    const idx = messages.lastIndexOf(lastUser);
    const historyBefore = messages.slice(0, idx).slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));
    await runStreamingTurn({
      module: 'chat',
      prompt: lastUser.content,
      historyForApi: historyBefore,
      reuseExistingChat: true,
    });
  }, [messages, runStreamingTurn]);

  const handleQuickSearchFromHome = useCallback(
    (prompt: string) => {
      handleNewChat();
      if (user) {
        void runStreamingTurn({
          module: 'chat',
          prompt,
          historyForApi: [],
        });
      } else {
        setPrefillChatPrompt(prompt);
      }
    },
    [handleNewChat, user, runStreamingTurn]
  );

  const handleStudioRun = useCallback(
    async (
      module: StudioModuleType,
      prompt: string,
      options: ModulePromptOptions,
      attachment?: AttachedMedia
    ) => {
      await runStreamingTurn({
        module,
        prompt,
        options,
        attachment,
        historyForApi: [],
      });
    },
    [runStreamingTurn]
  );

  const handleCreateNote = useCallback(
    async (title: string, content: string, category: string) => {
      if (user) {
        const created = await createNoteDoc({ userId: user.uid, title, content, category });
        setNotes((prev) => [created, ...prev]);
      } else {
        const now = Date.now();
        setNotes((prev) => [
          { id: createClientId('note'), userId: 'preview', title, content, category, createdAtMs: now, updatedAtMs: now },
          ...prev,
        ]);
      }
    },
    [user]
  );

  const handleDeleteNote = useCallback(
    async (id: string) => {
      if (user) await deleteNoteDoc(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    },
    [user]
  );

  const handleCreateFavorite = useCallback(
    async (title: string, prompt: string, module: ModuleId) => {
      if (user) {
        const created = await createFavoritePromptDoc({ userId: user.uid, title, prompt, module });
        setFavorites((prev) => [created, ...prev]);
      } else {
        setFavorites((prev) => [
          { id: createClientId('fav'), userId: 'preview', title, prompt, module, createdAtMs: Date.now() },
          ...prev,
        ]);
      }
    },
    [user]
  );

  const handleDeleteFavorite = useCallback(
    async (id: string) => {
      if (user) await deleteFavoritePromptDoc(id);
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    },
    [user]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Initializing AGS AI ASSISTANT...
          </p>
        </div>
      </div>
    );
  }

  if (!user && !previewMode) {
    return (
      <>
        <SplashScreen />
        <SignInScreen
          providers={providers}
          loadingAuth={loadingAuth}
          authError={authError}
          onSignIn={signInWithGoogle}
          onDismissError={clearAuthError}
        />
      </>
    );
  }

  return (
    <>
      <SplashScreen />
      <DashboardShell
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setChatError(null);
          setActiveTab(tab);
        }}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        deletingConversationIds={deletingConvIds}
        models={models}
        providers={providers}
        selectedModelId={selectedModelId}
        onSelectModel={setSelectedModelId}
        theme={settings.theme}
        onToggleTheme={() =>
          void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        uiLanguage={settings.uiLanguage}
        profile={profile}
        isAdmin={isAdmin}
        notifications={notifications}
        disabledModules={disabledModules}
      >
        {activeTab === 'home' && (
          <DashboardHome
            profile={profile}
            uiLanguage={settings.uiLanguage}
            conversations={conversations}
            models={models}
            providers={providers}
            selectedModelId={selectedModelId}
            onSelectTab={(tab) => {
              setChatError(null);
              setActiveTab(tab);
            }}
            onQuickSearchSubmit={handleQuickSearchFromHome}
            onSelectConversation={handleSelectConversation}
            onNewChat={handleNewChat}
          />
        )}

        {activeTab === 'tools' && (
          <ToolsHub
            uiLanguage={settings.uiLanguage}
            disabledModules={disabledModules}
            onSelectTab={(tab) => {
              setChatError(null);
              setActiveTab(tab);
            }}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            uiLanguage={settings.uiLanguage}
            userId={user?.uid || null}
            conversations={conversations}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
            deletingConversationIds={deletingConvIds}
            onNewChat={handleNewChat}
          />
        )}

        {activeTab === 'chat' && (
          <ChatWorkspace
            messages={messages}
            conversationTitle={activeConversation?.title || 'AGS AI Chat'}
            loadingMessages={loadingMessages}
            isStreaming={isStreaming}
            streamingText={streamingText}
            error={chatError}
            voiceEnabled={settings.voiceEnabled}
            ttsRate={settings.ttsRate}
            uiLanguage={settings.uiLanguage}
            supportsVision={Boolean(activeModel?.supportsVision)}
            supportsPdf={Boolean(activeModel?.supportsPdf)}
            requiresSignInForSend={!user}
            onSend={handleChatSend}
            onRegenerate={handleRegenerateLast}
            onSaveFavoritePrompt={(prompt) =>
              handleCreateFavorite(sanitizeConversationTitle(prompt), prompt, 'chat')
            }
            onStopStreaming={handleStopStreaming}
            onClearError={() => setChatError(null)}
            onRequestSignIn={signInWithGoogle}
            prefillPrompt={prefillChatPrompt}
            onClearPrefill={() => setPrefillChatPrompt(null)}
          />
        )}

        {activeTab === 'creative' && (
          <CreativeStudio
            user={user}
            dailyTokenLimit={settings.dailyTokenLimit}
            isStreaming={isStreaming}
            scriptOutput={studioOutput}
            scriptError={chatError}
            requiresSignIn={!user}
            onRunVideoScript={(prompt, options) =>
              runStreamingTurn({ module: 'creative', prompt, options, historyForApi: [] })
            }
            onStopStreaming={handleStopStreaming}
            onClearScriptError={() => setChatError(null)}
            onRequestSignIn={signInWithGoogle}
            onRecordImageUsage={async (tokensUsed, estimatedCostUsd, dateKey) => {
              if (!user) return;
              const row = await createUsageRecordDoc({
                userId: user.uid,
                module: 'creative',
                provider: 'gemini',
                model: 'gemini-3.1-flash-lite-image',
                promptTokens: tokensUsed,
                completionTokens: 0,
                totalTokens: tokensUsed,
                estimatedCostUsd,
                dateKey,
              });
              setUsageRecords((prev) => [row, ...prev]);
            }}
          />
        )}

        {activeTab === 'coding' && (
          <CodingLab
            isStreaming={isStreaming}
            outputText={studioOutput}
            error={chatError}
            requiresSignIn={!user}
            onRunCoding={(prompt, options) =>
              runStreamingTurn({ module: 'coding', prompt, options, historyForApi: [] })
            }
            onStopStreaming={handleStopStreaming}
            onClearError={() => setChatError(null)}
            onRequestSignIn={signInWithGoogle}
          />
        )}

        {(activeTab === 'youtube-seo' ||
          activeTab === 'study' ||
          activeTab === 'story' ||
          activeTab === 'translator') && (
          <StudioModules
            module={activeTab}
            isStreaming={isStreaming}
            outputText={studioOutput}
            error={chatError}
            voiceEnabled={settings.voiceEnabled}
            ttsRate={settings.ttsRate}
            uiLanguage={settings.uiLanguage}
            supportsPdf={Boolean(activeModel?.supportsPdf)}
            requiresSignInForSend={!user}
            onRunModule={handleStudioRun}
            onStopStreaming={handleStopStreaming}
            onClearError={() => setChatError(null)}
            onRequestSignIn={signInWithGoogle}
          />
        )}

        {activeTab === 'smart-tools' && (
          <SmartTools
            userId={user?.uid || null}
            notes={notes}
            favorites={favorites}
            isStreaming={isStreaming}
            summaryOutput={studioOutput}
            summaryError={chatError}
            requiresSignIn={!user}
            onRunSummarizer={(prompt, options) =>
              runStreamingTurn({ module: 'summarizer', prompt, options, historyForApi: [] })
            }
            onStopStreaming={handleStopStreaming}
            onClearError={() => setChatError(null)}
            onCreateNote={handleCreateNote}
            onDeleteNote={handleDeleteNote}
            onCreateFavorite={handleCreateFavorite}
            onDeleteFavorite={handleDeleteFavorite}
            onRunFavoriteInChat={(prompt) => {
              setPrefillChatPrompt(prompt);
              setActiveTab('chat');
            }}
            onRequestSignIn={signInWithGoogle}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsAndProfile
            profile={profile}
            settings={settings}
            models={models}
            providers={providers}
            usageRecords={usageRecords}
            loadingUsage={loadingUsage}
            isSignedIn={Boolean(user)}
            isAdmin={isAdmin}
            onUpdateSettings={updateSettings}
            onSignOut={signOutUser}
            onSignIn={signInWithGoogle}
            onOpenAdmin={() => setActiveTab('admin')}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard
            user={user}
            isAdmin={isAdmin}
            onConfigUpdated={refreshCatalog}
          />
        )}
      </DashboardShell>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
