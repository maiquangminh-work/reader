import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronDown, Copy } from 'lucide-react';

export interface ThinkingPhaseProps {
  phases: string[];
  intervalMs?: number;
  done?: boolean;
  durationMs?: number;
  size?: 'sm' | 'md';
  variant?: 'pill' | 'plain';
}

export type AgentTraceStatus = 'running' | 'success' | 'error';

export interface AgentTraceRecord {
  id: string;
  name: string;
  summary: string;
  status: AgentTraceStatus;
  durationMs?: number;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
}

export interface ModelReadinessStats {
  modelName: string;
  promptChars: number;
  knowledgeChars: number;
  manualCount: number;
  goodCount: number;
  fixedCount: number;
  voiceCount: number;
}

export type AiLabTabKey = 'models' | 'playground' | 'dataset';

const SPINNER_RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

function formatDuration(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 1000) {
    return `${Math.round(safe)}ms`;
  }
  return `${(safe / 1000).toFixed(1)}s`;
}

function RaySpinner({ size }: { size: number }) {
  return (
    <svg
      className="aui-ray-spinner"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      {SPINNER_RAYS.map((angle, idx) => (
        <line
          key={angle}
          x1="8"
          y1="2"
          x2="8"
          y2="4.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          transform={`rotate(${angle} 8 8)`}
          opacity={0.2 + ((idx + 1) / SPINNER_RAYS.length) * 0.8}
        />
      ))}
    </svg>
  );
}

function CheckGlyph({ size }: { size: number }) {
  return (
    <svg
      className="aui-check-glyph"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ThinkingLoader({
  phases,
  intervalMs = 1800,
  done = false,
  durationMs,
  size = 'md',
  variant = 'pill',
}: ThinkingPhaseProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const startRef = useRef<number>(Date.now());
  const [settledMs, setSettledMs] = useState<number | null>(
    durationMs !== undefined ? durationMs : null
  );

  const clampedInterval = Math.max(300, intervalMs);
  const safePhases = phases.length > 0 ? phases : ['Đang xử lý...'];

  useEffect(() => {
    if (done) {
      setSettledMs(durationMs !== undefined ? durationMs : Date.now() - startRef.current);
      return;
    }
    startRef.current = Date.now();
    setSettledMs(null);
    setPhaseIndex(0);
  }, [done, durationMs]);

  useEffect(() => {
    if (done || safePhases.length <= 1) return;
    const timer = window.setInterval(() => {
      setPhaseIndex((prev) => (prev + 1) % safePhases.length);
    }, clampedInterval);
    return () => window.clearInterval(timer);
  }, [done, safePhases.length, clampedInterval]);

  const iconSize = size === 'sm' ? 12 : 14;
  const currentText = done
    ? `Đã xử lý · ${formatDuration(durationMs ?? settledMs ?? 0)}`
    : safePhases[phaseIndex % safePhases.length];

  return (
    <span
      className={`aui-thinking is-${variant} is-${size} ${done ? 'is-done' : 'is-running'}`}
      role={done ? undefined : 'status'}
      aria-live={done ? undefined : 'polite'}
    >
      <span className="aui-thinking-icon">
        {done ? <CheckGlyph size={iconSize} /> : <RaySpinner size={iconSize} />}
      </span>
      <span className="aui-thinking-label-viewport">
        <span
          key={done ? 'done' : phaseIndex}
          className="aui-thinking-label"
        >
          {currentText}
        </span>
      </span>
    </span>
  );
}

export function ToolCallCard({ trace }: { trace: AgentTraceRecord }) {
  const [open, setOpen] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const hasDetails =
    trace.input !== undefined ||
    trace.output !== undefined ||
    Boolean(trace.error);

  const scheduleCopyReset = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      timerRef.current = null;
    }, 1500);
  };

  const handleCopy = async () => {
    if (!navigator.clipboard?.writeText) {
      setCopyState('failed');
      scheduleCopyReset();
      return;
    }
    const payload: Record<string, unknown> = {
      name: trace.name,
      status: trace.status,
    };
    if (trace.durationMs !== undefined) payload.durationMs = trace.durationMs;
    if (trace.input !== undefined) payload.input = trace.input;
    if (trace.output !== undefined) payload.output = trace.output;
    if (trace.error !== undefined) payload.error = trace.error;

    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopyState('copied');
      scheduleCopyReset();
    } catch {
      setCopyState('failed');
      scheduleCopyReset();
    }
  };

  return (
    <div className={`aui-trace-card is-${trace.status} ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="aui-trace-head"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`aui-trace-status is-${trace.status}`}>
          {trace.status === 'running' ? (
            <RaySpinner size={13} />
          ) : trace.status === 'error' ? (
            <AlertCircle size={13} />
          ) : (
            <Check size={13} />
          )}
        </span>
        <span className="aui-trace-name">{trace.name}</span>
        <span className="aui-trace-summary">{trace.summary}</span>
        {trace.durationMs !== undefined && (
          <span className="aui-trace-duration">
            {formatDuration(trace.durationMs)}
          </span>
        )}
        <ChevronDown
          size={13}
          className={`aui-trace-chevron ${open ? 'is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="aui-trace-body">
          {trace.error && (
            <div className="aui-trace-error">{trace.error}</div>
          )}

          {trace.input !== undefined && (
            <div className="aui-trace-section">
              <div className="aui-trace-section-label">Input</div>
              <pre className="aui-trace-json">
                {JSON.stringify(trace.input, null, 2)}
              </pre>
            </div>
          )}

          {trace.output !== undefined && (
            <div className="aui-trace-section">
              <div className="aui-trace-section-label">Output</div>
              <pre className="aui-trace-json">
                {JSON.stringify(trace.output, null, 2)}
              </pre>
            </div>
          )}

          {hasDetails && (
            <div className="aui-trace-actions">
              <button
                type="button"
                className={`aui-trace-copy ${copyState === 'copied' ? 'is-copied' : ''}`}
                onClick={() => void handleCopy()}
              >
                {copyState === 'copied' ? <Check size={12} /> : <Copy size={12} />}
                {copyState === 'copied'
                  ? 'Đã chép'
                  : copyState === 'failed'
                    ? 'Không chép được'
                    : 'Sao chép'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ModelContextStrip({
  stats,
  onSelectTab,
}: {
  stats: ModelReadinessStats;
  onSelectTab: (tab: AiLabTabKey) => void;
}) {
  const totalExamples = stats.manualCount + stats.goodCount + stats.fixedCount;

  return (
    <div className="aui-context-strip" role="region" aria-label="Thông số ngữ cảnh model">
      <div className="aui-context-brand">
        <span className="aui-context-dot" aria-hidden="true" />
        <strong className="aui-context-name">{stats.modelName}</strong>
      </div>

      <div className="aui-context-metrics">
        <button
          type="button"
          className="aui-metric-cell"
          onClick={() => onSelectTab('models')}
        >
          <span className="aui-metric-label">Chỉ dẫn</span>
          <span className="aui-metric-value">
            {stats.promptChars.toLocaleString('vi-VN')} ký tự
          </span>
        </button>

        <button
          type="button"
          className="aui-metric-cell"
          onClick={() => onSelectTab('models')}
        >
          <span className="aui-metric-label">Tri thức</span>
          <span className={`aui-metric-value ${stats.knowledgeChars === 0 ? 'is-empty' : ''}`}>
            {stats.knowledgeChars > 0
              ? `${stats.knowledgeChars.toLocaleString('vi-VN')} ký tự`
              : 'Trống'}
          </span>
        </button>

        <button
          type="button"
          className="aui-metric-cell"
          onClick={() => onSelectTab('playground')}
        >
          <span className="aui-metric-label">Ví dụ dạy</span>
          <span className="aui-metric-value">
            {totalExamples}
            <span className="aui-metric-sub">
              {stats.manualCount} tay / {stats.goodCount} chuẩn / {stats.fixedCount} sửa
            </span>
          </span>
        </button>

        <button
          type="button"
          className="aui-metric-cell"
          onClick={() => onSelectTab('dataset')}
        >
          <span className="aui-metric-label">Mẫu giọng</span>
          <span className="aui-metric-value">{stats.voiceCount}</span>
        </button>
      </div>
    </div>
  );
}
