import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { GeminiVisionError, testGeminiApiConnection } from '../../services';
import { GEMINI_VISION_MODEL_OPTIONS, hasConfiguredApiKey } from '../../storage';
import type { AiSettings, GeminiVisionModelId } from '../../types';

interface AiSettingsCardProps {
  aiSettings: AiSettings;
  highlightOnMount?: boolean;
  onSaveAiSettings: (next: AiSettings) => void;
  onClearAiSettings: () => void;
}

interface StatusFeedback {
  type: 'success' | 'error';
  message: string;
}

export function AiSettingsCard({
  aiSettings,
  highlightOnMount = false,
  onSaveAiSettings,
  onClearAiSettings,
}: AiSettingsCardProps) {
  const headingId = useId();
  const apiKeyInputId = useId();
  const apiKeyHintId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const testAbortRef = useRef<AbortController | null>(null);

  const [apiKeyDraft, setApiKeyDraft] = useState(aiSettings.apiKey);
  const [modelDraft, setModelDraft] = useState<GeminiVisionModelId>(
    aiSettings.model,
  );
  const [prevAiSettings, setPrevAiSettings] = useState(aiSettings);
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<StatusFeedback | null>(
    null,
  );
  const [isHighlighted, setIsHighlighted] = useState(Boolean(highlightOnMount));
  const [prevHighlightOnMount, setPrevHighlightOnMount] =
    useState(highlightOnMount);

  if (
    aiSettings.apiKey !== prevAiSettings.apiKey ||
    aiSettings.model !== prevAiSettings.model
  ) {
    setPrevAiSettings(aiSettings);
    setApiKeyDraft(aiSettings.apiKey);
    setModelDraft(aiSettings.model);
  }

  if (highlightOnMount !== prevHighlightOnMount) {
    setPrevHighlightOnMount(highlightOnMount);
    setIsHighlighted(Boolean(highlightOnMount));
  }

  useEffect(() => {
    if (!highlightOnMount) return;
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const timerId = window.setTimeout(() => {
      setIsHighlighted(false);
    }, 2200);
    return () => window.clearTimeout(timerId);
  }, [highlightOnMount]);

  useEffect(() => {
    return () => {
      testAbortRef.current?.abort();
    };
  }, []);

  const configured = hasConfiguredApiKey(aiSettings);
  const hasUnsavedChanges =
    apiKeyDraft.trim() !== aiSettings.apiKey ||
    modelDraft !== aiSettings.model;

  const handleSave = () => {
    const trimmedKey = apiKeyDraft.trim();
    setApiKeyDraft(trimmedKey);
    onSaveAiSettings({
      apiKey: trimmedKey,
      model: modelDraft,
    });
    setStatusFeedback({
      type: 'success',
      message: trimmedKey
        ? '已儲存 Gemini API Key 與辨識模型設定至本機瀏覽器。'
        : '已儲存辨識模型設定（目前尚未填入 API Key）。',
    });
  };

  const handleTestConnection = async () => {
    testAbortRef.current?.abort();
    const controller = new AbortController();
    testAbortRef.current = controller;

    setIsTesting(true);
    setStatusFeedback(null);

    try {
      const result = await testGeminiApiConnection({
        apiKey: apiKeyDraft.trim(),
        model: modelDraft,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      const matchedOption = GEMINI_VISION_MODEL_OPTIONS.find(
        (option) => option.id === result.model,
      );
      const modelLabel = matchedOption ? matchedOption.label : result.model;
      setStatusFeedback({
        type: 'success',
        message: `連線測試成功！模型「${modelLabel}」可正常使用。`,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof GeminiVisionError || error instanceof Error
          ? error.message
          : '連線測試失敗，請確認 API Key 與網路狀態後再試。';
      setStatusFeedback({
        type: 'error',
        message,
      });
    } finally {
      if (testAbortRef.current === controller) {
        testAbortRef.current = null;
        setIsTesting(false);
      }
    }
  };

  const handleClear = () => {
    testAbortRef.current?.abort();
    testAbortRef.current = null;
    setIsTesting(false);
    setApiKeyDraft('');
    onClearAiSettings();
    setStatusFeedback({
      type: 'success',
      message: '已從本機清除 Gemini API Key。',
    });
  };

  return (
    <section
      ref={sectionRef}
      id="ai-vision-settings"
      aria-labelledby={headingId}
      className={`scroll-mt-24 rounded-2xl border bg-white p-4 shadow-xs transition-all duration-300 sm:p-6 dark:bg-slate-900 ${
        isHighlighted
          ? 'border-emerald-500 ring-2 ring-emerald-500/40 dark:border-emerald-400 dark:ring-emerald-400/35'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles
              className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h2
              id={headingId}
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              AI 圖片辨識設定（Gemini API）
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            採用自備金鑰（BYOK）模式，由瀏覽器直接呼叫 Gemini API 進行餐點實拍估算與營養標示辨識
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center self-start rounded-full px-2.5 py-1 text-xs font-semibold ${
            configured
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {configured ? '已設定本機金鑰' : '尚未設定金鑰'}
        </span>
      </div>

      {/* API Key Input */}
      <div className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={apiKeyInputId}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Gemini API Key</span>
          </label>
          {hasUnsavedChanges && (
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              尚有未儲存的變更
            </span>
          )}
        </div>

        <div className="flex items-stretch gap-2">
          <input
            id={apiKeyInputId}
            name="geminiApiKey"
            type={showApiKey ? 'text' : 'password'}
            value={apiKeyDraft}
            onChange={(e) => {
              setApiKeyDraft(e.target.value);
              if (statusFeedback) {
                setStatusFeedback(null);
              }
            }}
            placeholder="貼上您的 Gemini API Key（例如 AIza...）"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby={apiKeyHintId}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus-visible:outline-emerald-400"
          />
          <button
            type="button"
            onClick={() => setShowApiKey((prev) => !prev)}
            aria-label={showApiKey ? '隱藏 API Key' : '顯示 API Key'}
            aria-pressed={showApiKey}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-emerald-400"
          >
            {showApiKey ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Model Selector */}
      <fieldset className="mt-5 space-y-2">
        <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          AI 視覺辨識模型
        </legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {GEMINI_VISION_MODEL_OPTIONS.map((option) => {
            const checked = modelDraft === option.id;
            return (
              <label
                key={option.id}
                className={`flex min-h-11 cursor-pointer flex-col justify-between rounded-xl border p-3 transition-colors ${
                  checked
                    ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-400 dark:bg-emerald-950/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                }`}
              >
                <input
                  type="radio"
                  name="gemini-vision-model"
                  value={option.id}
                  checked={checked}
                  onChange={() => {
                    setModelDraft(option.id);
                    if (statusFeedback) {
                      setStatusFeedback(null);
                    }
                  }}
                  className="sr-only"
                />
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {option.label}
                </span>
                <span className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-400">
                  {option.description}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Action Buttons */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={isTesting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>儲存設定</span>
        </button>

        <button
          type="button"
          onClick={handleTestConnection}
          disabled={isTesting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {isTesting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Wifi className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isTesting ? '測試連線中...' : '測試連線'}</span>
        </button>

        <button
          type="button"
          onClick={handleClear}
          disabled={isTesting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>清除金鑰</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {statusFeedback && (
        <div
          role={statusFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold leading-relaxed ${
            statusFeedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
          }`}
        >
          {statusFeedback.type === 'error' ? (
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{statusFeedback.message}</span>
        </div>
      )}

      {/* Privacy & Mobile Usage Notice */}
      <div
        id={apiKeyHintId}
        className="mt-5 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300"
      >
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        <p>
          API Key 僅儲存於此瀏覽器本機（LocalStorage），匯出 JSON 備份時不會包含金鑰；若要在手機使用，用手機瀏覽器開啟本網頁並貼上同一把 API Key 即可（建議在 Google Cloud Console 設定網域白名單）。
        </p>
      </div>
    </section>
  );
}
