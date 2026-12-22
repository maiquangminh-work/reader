export type SupportedExtension =
  | '.doc'
  | '.docx'
  | '.xls'
  | '.xlsx'
  | '.csv'
  | '.pdf'
  | '.png'
  | '.jpg'
  | '.jpeg'
  | '.webp'
  | '.txt'
  | '.md'
  | '.rtf'
  | '.json'
  | '.html';

export type HighlightCategory =
  | 'key-point'      // Điểm chính / Trọng tâm
  | 'risk-warning'   // Rủi ro / Lưu ý / Trọng yếu
  | 'procedure'      // Thủ tục / Yêu cầu thực hiện
  | 'definition'     // Định nghĩa / Căn cứ / Chuẩn mực
  | 'question';      // Câu hỏi cần đào sâu / Ghi chú cá nhân

// Clean, intuitive user highlight colors for minimalist reading
export type MarkColor = 'yellow' | 'green' | 'blue' | 'pink';
export type InlineMarkStyle = 'highlight' | 'bold' | 'bold-highlight';

export type BlockKind = 'heading' | 'paragraph' | 'table' | 'list-item' | 'sheet-header' | 'code' | 'page-break';

export interface DocumentBlock {
  id: string;
  kind: BlockKind;
  level?: number;
  text: string;
  rows?: string[][];
  sheetName?: string;
  sectionId?: string;
  autoImportanceScore: number;
  autoCategory?: HighlightCategory;
  autoReason?: string;
  matchedTerms?: string[];
}

export interface OutlineSection {
  id: string;
  title: string;
  level: number;
  blockId: string;
  keyPointCount: number;
}

export interface GlossaryHit {
  term: string;
  fullMeaning: string;
  explanation: string;
  occurrences: number;
}

export interface AutoTakeaway {
  id: string;
  blockId: string;
  category: HighlightCategory;
  title: string;
  excerpt: string;
  reason: string;
  score: number;
}

export interface ParsedDocument {
  id: string;
  fileName: string;
  filePath?: string;
  extension: string;
  fileSize: number;
  importedAt: string;
  wordCount: number;
  estimatedReadMinutes: number;
  ocrUsed?: boolean;
  sheetNames?: string[];
  blocks: DocumentBlock[];
  outline: OutlineSection[];
  autoTakeaways: AutoTakeaway[];
  glossaryHits: GlossaryHit[];
  summaryStats: {
    headingCount: number;
    tableCount: number;
    keyPointCount: number;
    riskCount: number;
    procedureCount: number;
  };
}

// 1. Highlight theo khung (Frame around an entire paragraph, list item, or table)
export interface BlockFrameMark {
  id: string;
  docId: string;
  blockId: string;
  color: MarkColor;
  note?: string;
  createdAt: string;
}

// 2. Bôi đậm từ hoặc tô màu cụm từ người dùng chọn (Word/phrase bold or highlight)
export interface InlineTextMark {
  id: string;
  docId: string;
  blockId: string;
  text: string;
  style: InlineMarkStyle; // 'bold' | 'highlight' | 'bold-highlight'
  color: MarkColor;
  createdAt: string;
}

export interface FolderTreeNode {
  name: string;
  path: string;
  isDirectory: boolean;
  extension?: string;
  size?: number;
  children?: FolderTreeNode[];
  fileCount?: number;
}

export type AIProviderId =
  | 'gemini-3.8-flash'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'groq-qwen3.8'
  | 'groq-gpt-oss-120b'
  | 'cerebras-gpt-oss-120b'
  | 'openrouter-free'
  | 'openrouter-nemotron-ultra'
  | 'mistral-large'
  | 'ollama-local';

export interface AIProviderStatus {
  id: AIProviderId;
  label: string;
  modelName: string;
  tierLabel: string;
  description: string;
  envVarName: string;
  supportsWebSearch: boolean;
  configured: boolean;
}

export type AIGroundingMode = 'internal-only' | 'with-web-sources';

export type AIActionType =
  | 'summarize'
  | 'auto-frame'
  | 'explain-selection'
  | 'ask';

export interface AISuggestedFrame {
  blockId: string;
  reason: string;
}

export interface AISourceCitation {
  title: string;
  uri: string;
}

export interface AIChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  modelUsed?: string;
  groundingMode?: AIGroundingMode;
  sources?: AISourceCitation[];
  suggestedFrames?: AISuggestedFrame[];
  isStreaming?: boolean;
  createdAt: string;
}
