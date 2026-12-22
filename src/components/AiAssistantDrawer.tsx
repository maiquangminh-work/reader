import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Frame,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { analyzeDocumentWithAI } from '../services/documentApi.ts';
import type {
  AIActionType,
  AIMessage,
  AIProviderId,
  MarkColor,
  ParsedDocument,
} from '../types/document.ts';

interface ProviderOption {
  id: AIProviderId;
  label: string;
  tierLabel: string;
  requiresKey: boolean;
  keyUrl?: string;
  keyUrlLabel?: string;
  placeholder?: string;
}

const PROVIDER_OPTIONS: ProviderOption[] = [
  {
    id: 'gemini-free',
    label: 'Gemini 2.5 Flash (Miễn phí - Khuyên dùng)',
    tierLabel: 'Miễn phí · Ngữ cảnh 1M token tiếng Việt',
    requiresKey: true,
    keyUrl: 'https://aistudio.google.com/apikey',
    keyUrlLabel: 'Lấy key Gemini miễn phí',
    placeholder: 'AIzaSy...',
  },
  {
    id: 'openrouter-deepseek',
    label: 'DeepSeek R1 (Miễn phí - OpenRouter)',
    tierLabel: 'Miễn phí · Suy luận sâu',
    requiresKey: true,
    keyUrl: 'https://openrouter.ai/keys',
    keyUrlLabel: 'Lấy key OpenRouter miễn phí',
    placeholder: 'sk-or-v1-...',
  },
  {
    id: 'openrouter-llama',
    label: 'Llama 3.3 70B (Miễn phí - OpenRouter)',
    tierLabel: 'Miễn phí · Tốc độ nhanh',
    requiresKey: true,
    keyUrl: 'https://openrouter.ai/keys',
    keyUrlLabel: 'Lấy key OpenRouter miễn phí',
    placeholder: 'sk-or-v1-...',
  },
  {
    id: 'ollama-local',
    label: 'Ollama Local (Miễn phí - Offline)',
    tierLabel: 'Miễn phí · Chạy trên máy, không cần key',
    requiresKey: false,
  },
];

interface AiAssistantDrawerProps {
  activeDoc: ParsedDocument | null;
  provider: AIProviderId;
  apiKeys: Partial<Record<AIProviderId, string>>;
  ollamaModel: string;
  activeColor: MarkColor;
  pendingSelection: string | null;
  onClearPendingSelection: () => void;
  onProviderChange: (p: AIProviderId) => void;
  onApiKeyChange: (p: AIProviderId, key: string) => void;
  onOllamaModelChange: (model: string) => void;
  onApplyAiFrames: (
    docId: string,
    frames: Array<{ blockId: string; note?: string }>,
    color?: MarkColor
  ) => void;
  onJumpToBlock: (blockId: string) => void;
  onClose: () => void;
}

export function AiAssistantDrawer({
  activeDoc,
  provider,
  apiKeys,
  ollamaModel,
  activeColor,
  pendingSelection,
  onClearPendingSelection,
  onProviderChange,
  onApiKeyChange,
  onOllamaModelChange,
  onApplyAiFrames,
  onJumpToBlock,
  onClose,
}: AiAssistantDrawerProps) {
  const [showSettings, setShowSettings] = useState(
    () => !((apiKeys[provider] ?? '').trim()) && provider !== 'ollama-local'
  );
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messagesByDoc, setMessagesByDoc] = useState<Record<string, AIMessage[]>>({});
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const currentMeta =
    PROVIDER_OPTIONS.find((p) => p.id === provider) ?? PROVIDER_OPTIONS[0];
  const effectiveProvider: AIProviderId = currentMeta.id;
  const currentKey = apiKeys[effectiveProvider] ?? '';
  const messages = activeDoc ? messagesByDoc[activeDoc.id] ?? [] : [];

  useEffect(() => {
    if (provider !== effectiveProvider) {
      onProviderChange(effectiveProvider);
    }
  }, [provider, effectiveProvider, onProviderChange]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const appendMessage = (docId: string, msg: AIMessage) => {
    setMessagesByDoc((prev) => ({
      ...prev,
      [docId]: [...(prev[docId] ?? []), msg],
    }));
  };

  const runAction = async (
    action: AIActionType,
    opts?: { question?: string; selectedText?: string; userLabel?: string }
  ) => {
    if (!activeDoc || isLoading) return;

    const userLabel =
      opts?.userLabel ??
      (action === 'summarize'
        ? 'Tóm tắt điểm chính'
        : action === 'auto-frame'
          ? 'Tự chọn và đóng khung các đoạn chính'
          : action === 'explain-selection'
            ? `Giải thích: "${(opts?.selectedText ?? '').slice(0, 120)}${(opts?.selectedText ?? '').length > 120 ? '...' : ''}"`
            : opts?.question ?? '');

    appendMessage(activeDoc.id, {
      id: `u-${Date.now()}`,
      role: 'user',
      content: userLabel,
      createdAt: new Date().toISOString(),
    });

    setIsLoading(true);
    try {
      const res = await analyzeDocumentWithAI({
        provider: effectiveProvider,
        apiKey: currentKey.trim() || undefined,
        ollamaModel: effectiveProvider === 'ollama-local' ? ollamaModel : undefined,
        action,
        question: opts?.question,
        selectedText: opts?.selectedText,
        document: {
          fileName: activeDoc.fileName,
          blocks: activeDoc.blocks.map((b) => ({
            id: b.id,
            kind: b.kind,
            text: b.text,
            rows: b.rows,
          })),
        },
      });

      if (action === 'auto-frame' && res.suggestedFrames && res.suggestedFrames.length > 0) {
        onApplyAiFrames(
          activeDoc.id,
          res.suggestedFrames.map((f) => ({ blockId: f.blockId, note: f.reason })),
          activeColor
        );
      }

      appendMessage(activeDoc.id, {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        modelUsed: res.modelUsed,
        suggestedFrames: res.suggestedFrames,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi gọi AI.';
      appendMessage(activeDoc.id, {
        id: `e-${Date.now()}`,
        role: 'error',
        content: msg,
        createdAt: new Date().toISOString(),
      });
      if (/api key|chưa có/i.test(msg)) {
        setShowSettings(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (pendingSelection && activeDoc) {
      const sel = pendingSelection;
      onClearPendingSelection();
      void runAction('explain-selection', { selectedText: sel });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSelection, activeDoc?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || isLoading || !activeDoc) return;
    setQuestion('');
    void runAction('ask', { question: q, userLabel: q });
  };

  return (
    <aside className="saved-drawer ai-drawer">
      <div className="drawer-header">
        <strong className="ai-drawer-title">
          <Sparkles size={15} />
          <span>Trợ lý AI</span>
        </strong>
        <div className="drawer-header-actions">
          {activeDoc && messages.length > 0 && (
            <button
              type="button"
              className="icon-btn-sm"
              onClick={() =>
                setMessagesByDoc((prev) => ({ ...prev, [activeDoc.id]: [] }))
              }
              title="Xóa cuộc trò chuyện"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            className={`icon-btn ${showSettings ? 'is-tinted' : ''}`}
            onClick={() => setShowSettings((v) => !v)}
            title="Cài đặt model & API key"
          >
            <Settings size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={onClose} title="Đóng ngăn AI">
            <X size={17} />
          </button>
        </div>
      </div>

      {/* Compact Model Selector */}
      <div className="ai-model-bar">
        <select
          className="ai-model-select"
          value={effectiveProvider}
          onChange={(e) => onProviderChange(e.target.value as AIProviderId)}
          aria-label="Chọn model AI"
        >
          {PROVIDER_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="ai-model-meta">
          <span className="ai-tier-pill is-free">Miễn phí</span>
          <span className="ai-tier-desc">{currentMeta.tierLabel}</span>
        </div>
      </div>

      {/* Collapsible API Key / Local Settings */}
      {showSettings && (
        <div className="ai-settings-box">
          {currentMeta.requiresKey ? (
            <>
              <div className="ai-settings-row">
                <label htmlFor="ai-key-input">API Key (Miễn phí)</label>
                {currentMeta.keyUrl && (
                  <a
                    href={currentMeta.keyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ai-key-link"
                  >
                    {currentMeta.keyUrlLabel} <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <input
                id="ai-key-input"
                type="password"
                value={currentKey}
                onChange={(e) => onApiKeyChange(effectiveProvider, e.target.value)}
                placeholder={currentMeta.placeholder ?? 'Dán API key...'}
              />
              <p className="ai-settings-note">
                Key chỉ lưu cục bộ trên trình duyệt của bạn (<code>localStorage</code>).
              </p>
            </>
          ) : (
            <>
              <label htmlFor="ollama-model-input">Tên model Ollama trên máy</label>
              <input
                id="ollama-model-input"
                type="text"
                value={ollamaModel}
                onChange={(e) => onOllamaModelChange(e.target.value)}
                placeholder="qwen2.5:7b"
              />
              <p className="ai-settings-note">
                Cần cài và chạy Ollama tại <code>http://localhost:11434</code> (ví dụ: <code>ollama run qwen2.5:7b</code>).
              </p>
            </>
          )}
        </div>
      )}

      {/* Quick Action Buttons */}
      <div className="ai-quick-actions">
        <button
          type="button"
          className="ai-action-btn"
          disabled={isLoading || !activeDoc}
          onClick={() => void runAction('summarize')}
        >
          <Sparkles size={13} />
          <span>Tóm tắt điểm chính</span>
        </button>
        <button
          type="button"
          className="ai-action-btn"
          disabled={isLoading || !activeDoc}
          onClick={() => void runAction('auto-frame')}
        >
          <Frame size={13} />
          <span>AI tự đóng khung đoạn chính</span>
        </button>
      </div>

      {/* Scrollable Chat History */}
      <div className="ai-chat-list">
        {!activeDoc ? (
          <div className="ai-empty-hint">
            <p>
              Bạn có thể dán <strong>API Key</strong> ở ô Cài đặt phía trên ngay bây giờ.
            </p>
            <p className="ai-empty-sub">
              Chọn một tài liệu bên trái để bắt đầu phân tích.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="ai-empty-hint">
            <p>
              Chọn <strong>Tóm tắt điểm chính</strong> hoặc <strong>AI tự đóng khung đoạn chính</strong> ở trên, hoặc hỏi trực tiếp về nội dung tài liệu.
            </p>
            <p className="ai-empty-sub">
              Mẹo: Bôi đen bất kỳ đoạn chữ nào trên trang đọc và bấm <strong>Hỏi AI</strong> để được giải thích ngay.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`ai-msg is-${m.role}`}>
              <div className="ai-msg-content">{m.content}</div>
              {m.suggestedFrames && m.suggestedFrames.length > 0 && (
                <div className="ai-frames-list">
                  <div className="ai-frames-heading">
                    Đã đóng khung {m.suggestedFrames.length} đoạn quan trọng:
                  </div>
                  {m.suggestedFrames.map((f) => (
                    <button
                      key={f.blockId}
                      type="button"
                      className="ai-frame-chip"
                      onClick={() => onJumpToBlock(f.blockId)}
                    >
                      <strong>[{f.blockId}]</strong> {f.reason}
                    </button>
                  ))}
                </div>
              )}
              {m.modelUsed && (
                <div className="ai-msg-meta">{m.modelUsed}</div>
              )}
            </div>
          ))
        )}

        {isLoading && (
          <div className="ai-msg is-loading">
            <div className="simple-spinner" />
            <span>Đang phân tích tài liệu...</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Q&A Input */}
      <form className="ai-input-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            activeDoc
              ? 'Hỏi bất kỳ điều gì về tài liệu này...'
              : 'Chọn một tài liệu bên trái để đặt câu hỏi...'
          }
          disabled={isLoading || !activeDoc}
        />
        <button
          type="submit"
          disabled={isLoading || !activeDoc || !question.trim()}
          title="Gửi câu hỏi"
        >
          <Send size={15} />
        </button>
      </form>
    </aside>
  );
}
