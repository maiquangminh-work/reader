import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { marked, type Token, type Tokens } from 'marked';
import {
  ExternalLink,
  FileText,
  Frame,
  Globe,
  Info,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  analyzeDocumentWithAI,
  fetchAIProviders,
} from '../services/documentApi.ts';
import type {
  AIActionType,
  AIGroundingMode,
  AIMessage,
  AIProviderId,
  AIProviderStatus,
  MarkColor,
  ParsedDocument,
} from '../types/document.ts';

const FALLBACK_PROVIDERS: AIProviderStatus[] = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    modelName: 'gemini-3.8-flash',
    tierLabel: 'Google AI Studio · Miễn phí',
    description: 'Đời mới nhất cân bằng tốc độ, ngữ cảnh dài & Google Search nguồn uy tín.',
    envVarName: 'GEMINI_API_KEY',
    supportsWebSearch: true,
    configured: false,
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    modelName: 'gemini-4-hydrogen',
    tierLabel: 'Google AI Studio · Gemini 4 Free',
    description: 'Thế hệ Gemini 4 đầu tiên có bản miễn phí, hỗ trợ Google Search.',
    envVarName: 'GEMINI_API_KEY',
    supportsWebSearch: true,
    configured: false,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    modelName: 'gemini-3.5-flash-lite',
    tierLabel: 'Google AI Studio · Siêu nhẹ Free',
    description: 'Rất nhanh, phù hợp tóm tắt và tra cứu nhanh hạn mức cao.',
    envVarName: 'GEMINI_API_KEY',
    supportsWebSearch: true,
    configured: false,
  },
  {
    id: 'groq-qwen3.8',
    label: 'Qwen 3.8 27B (Groq)',
    modelName: 'qwen/qwen3.8-27b',
    tierLabel: 'Groq · Siêu tốc Free',
    description: 'Phản hồi tức thì trên phần cứng LPU, rất mượt với tiếng Việt.',
    envVarName: 'GROQ_API_KEY',
    supportsWebSearch: false,
    configured: false,
  },
  {
    id: 'groq-gpt-oss-120b',
    label: 'GPT-OSS 120B (Groq)',
    modelName: 'openai/gpt-oss-120b',
    tierLabel: 'Groq · Flagship Free',
    description: 'Mô hình 120B tốc độ cao trên Groq free tier.',
    envVarName: 'GROQ_API_KEY',
    supportsWebSearch: false,
    configured: false,
  },
  {
    id: 'cerebras-gpt-oss-120b',
    label: 'GPT-OSS 120B (Cerebras)',
    modelName: 'gpt-oss-120b',
    tierLabel: 'Cerebras · ~1M token/ngày',
    description: 'Throughput cực lớn trên Cerebras free tier.',
    envVarName: 'CEREBRAS_API_KEY',
    supportsWebSearch: false,
    configured: false,
  },
  {
    id: 'openrouter-free',
    label: 'OpenRouter Auto Free',
    modelName: 'openrouter/free',
    tierLabel: 'OpenRouter · Tự xoay Free',
    description: 'Tự chọn model miễn phí mạnh nhất đang hoạt động trên OpenRouter.',
    envVarName: 'OPENROUTER_API_KEY',
    supportsWebSearch: false,
    configured: false,
  },
  {
    id: 'openrouter-nemotron-ultra',
    label: 'Nemotron 3 Ultra 550B',
    modelName: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    tierLabel: 'OpenRouter · 1M ctx Free',
    description: 'NVIDIA 550B miễn phí với cửa sổ ngữ cảnh 1M token cho tài liệu dài.',
    envVarName: 'OPENROUTER_API_KEY',
    supportsWebSearch: false,
    configured: false,
  },
  {
    id: 'mistral-large',
    label: 'Mistral Large Latest',
    modelName: 'mistral-large-latest',
    tierLabel: 'Mistral Studio · Free mode',
    description: 'Mô hình flagship của Mistral Studio ở chế độ miễn phí.',
    envVarName: 'MISTRAL_API_KEY',
    supportsWebSearch: false,
    configured: false,
  },
  {
    id: 'ollama-local',
    label: 'Ollama Local',
    modelName: 'qwen3:8b',
    tierLabel: 'Offline · Không cần key',
    description: 'Chạy cục bộ hoàn toàn trên máy tính cá nhân.',
    envVarName: 'OLLAMA_URL',
    supportsWebSearch: false,
    configured: false,
  },
];

interface AiAssistantDrawerProps {
  activeDoc: ParsedDocument | null;
  provider: AIProviderId;
  groundingMode: AIGroundingMode;
  activeColor: MarkColor;
  pendingSelection: string | null;
  onClearPendingSelection: () => void;
  onProviderChange: (provider: AIProviderId) => void;
  onGroundingModeChange: (mode: AIGroundingMode) => void;
  onApplyAiFrames: (
    docId: string,
    frames: Array<{ blockId: string; note?: string }>,
    color?: MarkColor
  ) => void;
  onJumpToBlock: (blockId: string) => void;
  onClose: () => void;
}

function renderInlineTokens(tokens: Token[] | undefined, keyPrefix: string): ReactNode[] {
  if (!tokens) return [];
  return tokens.map((tok, i) => {
    const k = `${keyPrefix}-${i}`;
    switch (tok.type) {
      case 'strong':
        return (
          <strong key={k}>
            {renderInlineTokens((tok as Tokens.Strong).tokens, k)}
          </strong>
        );
      case 'em':
        return (
          <em key={k}>{renderInlineTokens((tok as Tokens.Em).tokens, k)}</em>
        );
      case 'codespan':
        return (
          <code key={k} className="md-inline-code">
            {(tok as Tokens.Codespan).text}
          </code>
        );
      case 'link': {
        const link = tok as Tokens.Link;
        const safeHref = /^https?:\/\//i.test(link.href) ? link.href : undefined;
        return safeHref ? (
          <a
            key={k}
            href={safeHref}
            target="_blank"
            rel="noreferrer"
            className="md-link"
          >
            {renderInlineTokens(link.tokens, k)}
          </a>
        ) : (
          <Fragment key={k}>{link.text}</Fragment>
        );
      }
      case 'br':
        return <br key={k} />;
      case 'text': {
        const t = tok as Tokens.Text;
        return t.tokens ? (
          <Fragment key={k}>{renderInlineTokens(t.tokens, k)}</Fragment>
        ) : (
          <Fragment key={k}>{t.text}</Fragment>
        );
      }
      default:
        return <Fragment key={k}>{'text' in tok ? String(tok.text ?? '') : tok.raw}</Fragment>;
    }
  });
}

function SafeMarkdown({ content }: { content: string }) {
  const tokens = marked.lexer(content);

  const renderBlock = (tok: Token, idx: number): ReactNode => {
    const k = `md-${idx}`;
    switch (tok.type) {
      case 'heading': {
        const h = tok as Tokens.Heading;
        const level = Math.min(4, Math.max(2, h.depth));
        const Tag = `h${level}` as 'h2' | 'h3' | 'h4';
        return (
          <Tag key={k} className="md-heading">
            {renderInlineTokens(h.tokens, k)}
          </Tag>
        );
      }
      case 'paragraph': {
        const p = tok as Tokens.Paragraph;
        return (
          <p key={k} className="md-paragraph">
            {renderInlineTokens(p.tokens, k)}
          </p>
        );
      }
      case 'list': {
        const list = tok as Tokens.List;
        const ListTag = list.ordered ? 'ol' : 'ul';
        return (
          <ListTag key={k} className="md-list">
            {list.items.map((item, itemIdx) => (
              <li key={`${k}-li-${itemIdx}`}>
                {item.tokens.map((sub, subIdx) =>
                  sub.type === 'text' && 'tokens' in sub && sub.tokens ? (
                    <Fragment key={`${k}-sub-${subIdx}`}>
                      {renderInlineTokens(sub.tokens, `${k}-sub-${subIdx}`)}
                    </Fragment>
                  ) : sub.type === 'list' ? (
                    renderBlock(sub, subIdx)
                  ) : sub.type === 'paragraph' ? (
                    <Fragment key={`${k}-sub-${subIdx}`}>
                      {renderInlineTokens(
                        (sub as Tokens.Paragraph).tokens,
                        `${k}-sub-${subIdx}`
                      )}
                    </Fragment>
                  ) : (
                    <Fragment key={`${k}-sub-${subIdx}`}>
                      {'text' in sub ? String(sub.text ?? '') : sub.raw}
                    </Fragment>
                  )
                )}
              </li>
            ))}
          </ListTag>
        );
      }
      case 'blockquote': {
        const bq = tok as Tokens.Blockquote;
        return (
          <blockquote key={k} className="md-blockquote">
            {bq.tokens.map((sub, subIdx) => renderBlock(sub, subIdx))}
          </blockquote>
        );
      }
      case 'code':
        return (
          <pre key={k} className="md-code-block">
            <code>{(tok as Tokens.Code).text}</code>
          </pre>
        );
      case 'hr':
        return <hr key={k} className="md-hr" />;
      case 'space':
        return null;
      default:
        return (
          <p key={k} className="md-paragraph">
            {'text' in tok ? String(tok.text ?? '') : tok.raw}
          </p>
        );
    }
  };

  return <div className="md-content">{tokens.map(renderBlock)}</div>;
}

function formatHostname(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./, '');
  } catch {
    return uri;
  }
}

export function AiAssistantDrawer({
  activeDoc,
  provider,
  groundingMode,
  activeColor,
  pendingSelection,
  onClearPendingSelection,
  onProviderChange,
  onGroundingModeChange,
  onApplyAiFrames,
  onJumpToBlock,
  onClose,
}: AiAssistantDrawerProps) {
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingEnv, setIsCheckingEnv] = useState(false);
  const [providers, setProviders] = useState<AIProviderStatus[]>(FALLBACK_PROVIDERS);
  const [messagesByDoc, setMessagesByDoc] = useState<Record<string, AIMessage[]>>({});
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const messages = activeDoc ? messagesByDoc[activeDoc.id] ?? [] : [];
  const configuredProviders = providers.filter((p) => p.configured);
  const visibleProviders =
    configuredProviders.length > 0 ? configuredProviders : [providers[0]];
  const selectedProvider =
    visibleProviders.find((p) => p.id === provider) ?? visibleProviders[0];

  const loadProviders = useCallback(async () => {
    setIsCheckingEnv(true);
    try {
      const list = await fetchAIProviders();
      if (list.length > 0) {
        setProviders(list);
      }
    } catch {
      // Keep fallback metadata
    } finally {
      setIsCheckingEnv(false);
    }
  }, []);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    if (
      configuredProviders.length > 0 &&
      !configuredProviders.some((p) => p.id === provider)
    ) {
      onProviderChange(configuredProviders[0].id);
    }
  }, [configuredProviders, provider, onProviderChange]);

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
    opts?: {
      question?: string;
      selectedText?: string;
      userLabel?: string;
      forceMode?: AIGroundingMode;
    }
  ) => {
    if (!activeDoc || isLoading) return;

    const effectiveMode: AIGroundingMode =
      action === 'auto-frame' ? 'internal-only' : opts?.forceMode ?? groundingMode;

    const userLabel =
      opts?.userLabel ??
      (action === 'summarize'
        ? 'Tóm tắt điểm chính của tài liệu'
        : action === 'auto-frame'
          ? 'Đóng khung các đoạn cốt lõi'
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
        provider: selectedProvider.id,
        groundingMode: effectiveMode,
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

      if (
        action === 'auto-frame' &&
        res.suggestedFrames &&
        res.suggestedFrames.length > 0
      ) {
        onApplyAiFrames(
          activeDoc.id,
          res.suggestedFrames.map((f) => ({ blockId: f.blockId, note: f.reason })),
          activeColor
        );
      }

      void loadProviders();
      appendMessage(activeDoc.id, {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        modelUsed: res.modelUsed,
        groundingMode: res.groundingMode,
        sources: res.sources,
        suggestedFrames: res.suggestedFrames,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Lỗi không xác định khi gọi AI.';
      void loadProviders();
      appendMessage(activeDoc.id, {
        id: `e-${Date.now()}`,
        role: 'error',
        content: msg,
        createdAt: new Date().toISOString(),
      });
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
        <div className="ai-drawer-title">
          <span className="ai-title-badge" aria-hidden="true">
            <Sparkles size={13} />
          </span>
          <strong>Trợ lý AI</strong>
        </div>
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
            className="icon-btn"
            onClick={onClose}
            title="Đóng sidebar AI"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {/* Model selector — only displays configured, ready-to-use models */}
      <div className="ai-model-section">
        <div className="ai-model-row">
          <select
            className="ai-model-select"
            value={selectedProvider.id}
            onChange={(e) => onProviderChange(e.target.value as AIProviderId)}
            aria-label="Chọn model AI"
          >
            {visibleProviders.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="icon-btn-sm ai-env-refresh"
            onClick={() => void loadProviders()}
            title="Làm mới danh sách model"
          >
            <RefreshCw size={13} className={isCheckingEnv ? 'spin' : ''} />
          </button>
        </div>
        <div className="ai-model-status-line">
          <span
            className={`ai-status-dot ${
              selectedProvider.configured ? 'is-ready' : 'is-missing'
            }`}
          />
          <span>
            {selectedProvider.configured
              ? selectedProvider.tierLabel
              : `${selectedProvider.tierLabel} · Chưa sẵn sàng`}
          </span>
        </div>
      </div>

      {/* Answer scope switch */}
      <div className="ai-scope-bar">
        <div
          className="ai-scope-segmented"
          role="group"
          aria-label="Phạm vi nguồn trả lời"
        >
          <button
            type="button"
            className={groundingMode === 'internal-only' ? 'is-active' : ''}
            onClick={() => onGroundingModeChange('internal-only')}
          >
            <FileText size={13} />
            <span>Chỉ trong file</span>
          </button>
          <button
            type="button"
            className={groundingMode === 'with-web-sources' ? 'is-active' : ''}
            onClick={() => onGroundingModeChange('with-web-sources')}
          >
            <Globe size={13} />
            <span>Kèm nguồn uy tín</span>
          </button>
        </div>
        <p className="ai-scope-desc">
          {groundingMode === 'internal-only'
            ? 'Chỉ trích xuất và trả lời dựa trên nội dung trong file tải lên.'
            : selectedProvider.supportsWebSearch
              ? 'Ưu tiên file tải lên, kết hợp Google Search dẫn link nguồn uy tín.'
              : 'Model này không tự tìm web trực tiếp — chọn Gemini để có link trích dẫn.'}
        </p>
      </div>

      {/* Calm notice only if NO AI model is configured on the server */}
      {configuredProviders.length === 0 && (
        <div className="ai-config-notice" role="status">
          <Info size={14} className="ai-config-notice-icon" />
          <span>
            Chưa cấu hình API key trên máy chủ. Điền{' '}
            <code>GEMINI_API_KEY</code> vào file <code>reader/.env</code> rồi bấm
            làm mới.
          </span>
        </div>
      )}

      {/* Quick actions */}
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
          <span>Đóng khung đoạn cốt lõi</span>
        </button>
        {groundingMode === 'with-web-sources' && (
          <button
            type="button"
            className="ai-action-btn is-web"
            disabled={isLoading || !activeDoc}
            onClick={() =>
              void runAction('ask', {
                forceMode: 'with-web-sources',
                userLabel: 'Đối chiếu quy định & nguồn uy tín liên quan',
                question:
                  'Hãy đối chiếu các điểm chính, thuật ngữ hoặc căn cứ pháp lý/chuẩn mực trong tài liệu này với nguồn uy tín chính thức hiện hành.',
              })
            }
          >
            <Globe size={13} />
            <span>Kiểm chứng nguồn ngoài</span>
          </button>
        )}
      </div>

      {/* Chat history */}
      <div className="ai-chat-list">
        {!activeDoc ? (
          <div className="ai-empty-hint">
            <p className="ai-empty-lead">
              Sẵn sàng đọc &amp; phân tích tài liệu của bạn.
            </p>
            <p>
              Chọn một tài liệu bên trái hoặc kéo thả file vào vùng đọc để bắt
              đầu hỏi đáp nội bộ hoặc đối chiếu nguồn uy tín.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="ai-empty-hint">
            <p className="ai-empty-lead">
              Sẵn sàng phân tích <strong>{activeDoc.fileName}</strong>
            </p>
            <p>
              Dùng nút tác vụ nhanh phía trên, đặt câu hỏi bên dưới, hoặc bôi đen
              bất kỳ đoạn chữ nào rồi bấm <strong>Hỏi Gemini</strong>.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`ai-msg is-${m.role}`}>
              {m.role === 'assistant' ? (
                <>
                  <div className="ai-msg-mode-row">
                    {m.groundingMode && (
                      <span
                        className={`ai-mode-badge ${
                          m.groundingMode === 'with-web-sources'
                            ? 'is-web'
                            : 'is-internal'
                        }`}
                      >
                        {m.groundingMode === 'with-web-sources' ? (
                          <>
                            <Globe size={11} /> Kèm nguồn uy tín
                          </>
                        ) : (
                          <>
                            <FileText size={11} /> Nội bộ tài liệu
                          </>
                        )}
                      </span>
                    )}
                    {m.modelUsed && (
                      <span className="ai-model-chip">{m.modelUsed}</span>
                    )}
                  </div>
                  <SafeMarkdown content={m.content} />
                </>
              ) : (
                <div className="ai-msg-content">{m.content}</div>
              )}

              {m.suggestedFrames && m.suggestedFrames.length > 0 && (
                <div className="ai-frames-list">
                  <div className="ai-frames-heading">
                    Đã đóng khung {m.suggestedFrames.length} đoạn quan trọng
                  </div>
                  {m.suggestedFrames.map((f) => (
                    <button
                      key={f.blockId}
                      type="button"
                      className="ai-frame-chip"
                      onClick={() => onJumpToBlock(f.blockId)}
                    >
                      <span className="ai-frame-id">{f.blockId}</span>
                      <span>{f.reason}</span>
                    </button>
                  ))}
                </div>
              )}

              {m.sources && m.sources.length > 0 && (
                <div className="ai-sources-list">
                  <div className="ai-sources-heading">Nguồn uy tín tham khảo</div>
                  {m.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="ai-source-link"
                    >
                      <span className="ai-source-title">{src.title}</span>
                      <span className="ai-source-domain">
                        {formatHostname(src.uri)}
                        <ExternalLink size={10} />
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {isLoading && (
          <div className="ai-msg is-loading">
            <div className="simple-spinner" />
            <span>
              {groundingMode === 'with-web-sources'
                ? 'Đang đọc tài liệu & tra cứu nguồn uy tín...'
                : 'Đang đọc nội bộ tài liệu...'}
            </span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Q&A input */}
      <form className="ai-input-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            activeDoc
              ? groundingMode === 'with-web-sources'
                ? 'Hỏi hoặc kiểm chứng với nguồn uy tín...'
                : 'Hỏi thông tin bên trong tài liệu...'
              : 'Mở một tài liệu để đặt câu hỏi...'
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
