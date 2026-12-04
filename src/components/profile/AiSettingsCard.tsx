import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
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
      className={`romer-panel scroll-mt-24 p-4 transition-colors duration-300 sm:p-6 ${
        isHighlighted
          ? 'border-[var(--accent-cyan)] ring-1 ring-[var(--accent-cyan)]'
          : 'border-[var(--border-subtle)]'
      }`}
    >
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold tabular-nums ${
                isHighlighted
                  ? 'border-[var(--accent-alert)] text-[var(--accent-alert)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              03
            </span>
            <h2
              id={headingId}
              className="text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg"
            >
              AI 圖片辨識設定（GEMINI API）
            </h2>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            採用自備金鑰（BYOK）模式，由瀏覽器直接呼叫 Gemini API 進行餐點實拍估算與營養標示辨識
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center self-start rounded-[5px] border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider uppercase ${
            configured
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]'
          }`}
        >
          {configured ? 'READY // 已設定本機金鑰' : 'UNSET // 尚未設定金鑰'}
        </span>
      </div>

      {/* API Key Input */}
      <div className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={apiKeyInputId}
            className="flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>GEMINI API KEY</span>
          </label>
          {hasUnsavedChanges && (
            <span className="font-mono text-[11px] font-semibold text-[var(--accent-alert)]">
              UNSAVED // 尚有未儲存的變更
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
            className="min-h-11 min-w-0 flex-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-2 font-mono text-base text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-secondary)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          />
          <button
            type="button"
            onClick={() => setShowApiKey((prev) => !prev)}
            aria-label={showApiKey ? '隱藏 API Key' : '顯示 API Key'}
            aria-pressed={showApiKey}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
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
      <fieldset className="mt-5 space-y-2.5">
        <legend className="font-mono text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
          VISION MODEL // AI 視覺辨識模型
        </legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {GEMINI_VISION_MODEL_OPTIONS.map((option, idx) => {
            const checked = modelDraft === option.id;
            return (
              <label
                key={option.id}
                className={`flex min-h-11 cursor-pointer flex-col justify-between rounded-[5px] border p-3.5 transition-colors ${
                  checked
                    ? 'border-[var(--border-strong)] bg-[var(--bg-inset)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-muted)]/60'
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
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {option.label}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <span className="mt-1.5 text-xs leading-snug text-[var(--text-secondary)]">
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
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>儲存設定</span>
        </button>

        <button
          type="button"
          onClick={handleTestConnection}
          disabled={isTesting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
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
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[5px] border border-[var(--accent-alert)] bg-transparent px-4 py-2 text-sm font-semibold text-[var(--accent-alert)] hover:bg-[var(--bg-inset)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-alert)]"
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
          className={`mt-4 flex items-start gap-2 rounded-[5px] border px-3.5 py-2.5 text-xs font-semibold leading-relaxed ${
            statusFeedback.type === 'error'
              ? 'border-[var(--accent-alert)] bg-[var(--bg-card)] text-[var(--accent-alert)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-muted)] text-[var(--text-primary)]'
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

      {/* Archival Privacy Notice */}
      <div
        id={apiKeyHintId}
        className="mt-5 flex items-start gap-2.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]"
      >
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-primary)]"
          aria-hidden="true"
        />
        <p>
          <span className="mr-1.5 font-mono text-[10px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
            PRIVACY //
          </span>
          API Key 僅儲存於此瀏覽器本機（LocalStorage），匯出 JSON 備份時不會包含金鑰；若要在手機使用，用手機瀏覽器開啟本網頁並貼上同一把 API Key 即可（建議在 Google Cloud Console 設定網域白名單）。
        </p>
      </div>
    </section>
  );
}
