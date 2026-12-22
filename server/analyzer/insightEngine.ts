import type {
  AutoTakeaway,
  DocumentBlock,
  GlossaryHit,
  HighlightCategory,
  OutlineSection,
} from '../../src/types/document.ts';

interface GlossaryDefinition {
  term: string;
  aliases: string[];
  fullMeaning: string;
  explanation: string;
}

const DOMAIN_GLOSSARY: GlossaryDefinition[] = [
  {
    term: 'CTKTM',
    aliases: ['CTKTM', 'CTKTM-BCTC'],
    fullMeaning: 'Chương trình kiểm toán mẫu Báo cáo tài chính',
    explanation: 'Bộ tài liệu hướng dẫn và biểu mẫu chuẩn do VACPA ban hành để kiểm toán viên thực hiện kiểm toán BCTC tuân thủ Chuẩn mực kiểm toán Việt Nam.',
  },
  {
    term: 'BCTC',
    aliases: ['BCTC'],
    fullMeaning: 'Báo cáo tài chính',
    explanation: 'Hệ thống báo cáo phản ánh tình hình tài chính, kết quả hoạt động kinh doanh và lưu chuyển tiền tệ của doanh nghiệp.',
  },
  {
    term: 'VSA',
    aliases: ['VSA', 'CMKiT'],
    fullMeaning: 'Chuẩn mực kiểm toán Việt Nam (Vietnamese Standards on Auditing)',
    explanation: 'Các quy định và hướng dẫn nghề nghiệp bắt buộc kiểm toán viên phải tuân thủ khi thực hiện kiểm toán.',
  },
  {
    term: 'KSNB',
    aliases: ['KSNB', 'HT KSNB', 'HTKSNB'],
    fullMeaning: 'Hệ thống Kiểm soát nội bộ',
    explanation: 'Quy trình do Ban quản trị, Ban giám đốc thiết kế và vận hành nhằm đảm bảo độ tin cậy của BCTC, hiệu quả hoạt động và tuân thủ pháp luật.',
  },
  {
    term: 'KTV',
    aliases: ['KTV'],
    fullMeaning: 'Kiểm toán viên',
    explanation: 'Người có đủ tiêu chuẩn chuyên môn thực hiện các thủ tục thu thập bằng chứng kiểm toán và đưa ra ý kiến kiểm toán.',
  },
  {
    term: 'BGĐ / BQT',
    aliases: ['BGĐ', 'BQT', 'HĐQT'],
    fullMeaning: 'Ban Giám đốc / Ban Quản trị / Hội đồng Quản trị',
    explanation: 'Các cấp lãnh đạo điều hành và giám sát doanh nghiệp được kiểm toán, chịu trách nhiệm lập và trình bày trung thực BCTC.',
  },
  {
    term: 'Mức trọng yếu (PM / OM / CTT)',
    aliases: ['mức trọng yếu', 'trọng yếu thực hiện', 'ngưỡng sai sót'],
    fullMeaning: 'Overall Materiality / Performance Materiality',
    explanation: 'Ngưỡng giá trị mà nếu sai sót vượt quá mức này (riêng lẻ hoặc tổng hợp) có thể làm thay đổi quyết định kinh tế của người sử dụng BCTC.',
  },
  {
    term: 'Rủi ro có sai sót trọng yếu (RoMM)',
    aliases: ['rủi ro có sai sót trọng yếu', 'rủi ro gian lận', 'rủi ro tiềm tàng', 'rủi ro kiểm soát'],
    fullMeaning: 'Risk of Material Misstatement',
    explanation: 'Rủi ro BCTC chứa đựng sai sót trọng yếu trước khi kiểm toán, bao gồm rủi ro ở cấp độ BCTC và cấp độ cơ sở dẫn liệu.',
  },
  {
    term: 'Cơ sở dẫn liệu (CSDL)',
    aliases: ['cơ sở dẫn liệu', 'CSDL', 'Hiện hữu', 'Đầy đủ', 'Đánh giá', 'Quyền và nghĩa vụ'],
    fullMeaning: 'Financial Statement Assertions',
    explanation: 'Các khẳng định của Ban Giám đốc về các khoản mục trên BCTC (Hiện hữu, Đầy đủ, Quyền & Nghĩa vụ, Đánh giá & Phân bổ, Trình bày & Thuyết minh).',
  },
  {
    term: 'VACPA',
    aliases: ['VACPA'],
    fullMeaning: 'Hội Kiểm toán viên hành nghề Việt Nam',
    explanation: 'Tổ chức nghề nghiệp chuyên môn về kế toán, kiểm toán tại Việt Nam, đơn vị cập nhật và ban hành CTKTM.',
  },
  {
    term: 'BCKQHDKD',
    aliases: ['BCKQHDKD', 'KQKD'],
    fullMeaning: 'Báo cáo kết quả hoạt động kinh doanh',
    explanation: 'Báo cáo tổng hợp doanh thu, chi phí và lợi nhuận của doanh nghiệp trong một kỳ kế toán.',
  },
  {
    term: 'BCĐKT',
    aliases: ['BCĐKT', 'CĐKT'],
    fullMeaning: 'Bảng cân đối kế toán',
    explanation: 'Báo cáo phản ánh tổng quát toàn bộ giá trị tài sản hiện có và nguồn hình thành tài sản đó tại một thời điểm nhất định.',
  },
  {
    term: 'KSCL',
    aliases: ['KSCL'],
    fullMeaning: 'Kiểm soát chất lượng cuộc kiểm toán',
    explanation: 'Quy trình soát xét độc lập nhằm đảm bảo hồ sơ kiểm toán đầy đủ bằng chứng thích hợp trước khi phát hành báo cáo.',
  },
];

interface PatternRule {
  category: HighlightCategory;
  weight: number;
  reason: string;
  regex: RegExp;
}

const PATTERN_RULES: PatternRule[] = [
  {
    category: 'risk-warning',
    weight: 34,
    reason: 'Cảnh báo rủi ro, gian lận hoặc sai sót trọng yếu cần đặc biệt chú ý',
    regex: /\b(lưu ý quan trọng|cảnh báo|rủi ro gian lận|sai sót trọng yếu|nghi ngờ|bất thường|không tuân thủ|ngoại trừ|trọng yếu|hoạt động liên tục|xung đột lợi ích|bên liên quan)\b/i,
  },
  {
    category: 'risk-warning',
    weight: 24,
    reason: 'Điểm lưu ý hoặc điều kiện ràng buộc bắt buộc',
    regex: /^(lưu ý|chú ý|quan trọng|cảnh báo)\s*[:\-]/i,
  },
  {
    category: 'key-point',
    weight: 32,
    reason: 'Mục tiêu cốt lõi, kết luận hoặc tổng hợp trọng tâm của tài liệu',
    regex: /\b(mục tiêu|kết luận|tóm tắt|trọng tâm|nguyên tắc chung|kết quả đạt được|ý kiến kiểm toán|tổng hợp kết quả|điểm chính)\b/i,
  },
  {
    category: 'procedure',
    weight: 28,
    reason: 'Thủ tục thực hiện, yêu cầu bắt buộc hoặc bước kiểm tra cụ thể',
    regex: /\b(bắt buộc|phải thực hiện|thủ tục kiểm toán|kiểm tra chi tiết|thử nghiệm kiểm soát|xác nhận bên thứ ba|đối chiếu|thu thập bằng chứng|soát xét|yêu cầu đối với)\b/i,
  },
  {
    category: 'definition',
    weight: 26,
    reason: 'Căn cứ pháp lý, chuẩn mực hoặc định nghĩa khái niệm nền tảng',
    regex: /\b(chuẩn mực|thông tư|nghị định|luật kiểm toán|VSA\s*\d+|được hiểu là|là việc|định nghĩa|căn cứ theo|quy định tại)\b/i,
  },
];

const HEADING_PATTERNS: Array<{ regex: RegExp; level: number }> = [
  { regex: /^(PHẦN|CHƯƠNG)\s+[IVXLC\d]+\b/i, level: 1 },
  { regex: /^[IVXLC]+\.\s+[A-ZÀ-ỸĐ]/u, level: 1 },
  { regex: /^(MỤC TIÊU|KẾT LUẬN|THỦ TỤC KIỂM TOÁN|CƠ SỞ DẪN LIỆU|LƯU Ý|HƯỚNG DẪN THỰC HIỆN|PHẠM VI ÁP DỤNG|NỘI DUNG CHÍNH)\b[:.]?$/iu, level: 2 },
  { regex: /^\d+\.\s+[A-ZÀ-ỸĐ]/u, level: 2 },
  { regex: /^\d+\.\d+\.?\s+\S+/u, level: 3 },
  { regex: /^[A-Z]\.\s+[A-ZÀ-ỸĐ]/u, level: 2 },
];

export function detectHeadingLevel(line: string): number | undefined {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 160) return undefined;

  for (const rule of HEADING_PATTERNS) {
    if (rule.regex.test(trimmed)) {
      return rule.level;
    }
  }

  // All uppercase short line (Vietnamese Unicode aware)
  // Avoid mistaking single-token answer keys (e.g. "BCADBACBAA") or codes for headings
  const isPureAnswerSequence = /^[A-D\s]+$/.test(trimmed);
  const lettersOnly = trimmed.replace(/[^a-zA-ZÀ-ỹĐđ]/g, '');
  const hasMultipleWords = /\s+/.test(trimmed);
  const isExplicitSingleWordHeading =
    /^(ĐÁP ÁN|MỤC TIÊU|KẾT LUẬN|LƯU Ý|PHỤ LỤC|TỔNG HỢP|BÀI LÀM|HƯỚNG DẪN)\b/i.test(
      trimmed
    );
  if (
    !isPureAnswerSequence &&
    (hasMultipleWords || isExplicitSingleWordHeading) &&
    lettersOnly.length >= 6 &&
    trimmed.length <= 110 &&
    lettersOnly === lettersOnly.toUpperCase() &&
    !/[.;,]$/.test(trimmed)
  ) {
    return 2;
  }

  return undefined;
}

export function analyzeAndEnrichBlocks(rawBlocks: Omit<DocumentBlock, 'autoImportanceScore'>[]): {
  blocks: DocumentBlock[];
  outline: OutlineSection[];
  autoTakeaways: AutoTakeaway[];
  glossaryHits: GlossaryHit[];
  wordCount: number;
  summaryStats: {
    headingCount: number;
    tableCount: number;
    keyPointCount: number;
    riskCount: number;
    procedureCount: number;
  };
} {
  let currentSectionId = 'sec-root';
  const outlineMap = new Map<string, OutlineSection>();
  let wordCount = 0;

  // Build corpus string for glossary counting
  const fullCorpusParts: string[] = [];

  const blocks: DocumentBlock[] = rawBlocks.map((raw) => {
    if (raw.kind === 'page-break') {
      return {
        ...raw,
        sectionId: currentSectionId,
        autoImportanceScore: 0,
      };
    }

    const cleanText = raw.text.trim();
    const rowText = raw.rows ? raw.rows.map((r) => r.join(' ')).join(' ') : '';
    const combinedText = `${cleanText} ${rowText}`.trim();

    fullCorpusParts.push(combinedText);
    const wordsInBlock = combinedText ? combinedText.split(/\s+/).length : 0;
    wordCount += wordsInBlock;

    if (raw.kind === 'heading' || raw.kind === 'sheet-header') {
      currentSectionId = `sec-${raw.id}`;
      const sec: OutlineSection = {
        id: currentSectionId,
        title: cleanText.slice(0, 120),
        level: raw.level ?? (raw.kind === 'sheet-header' ? 1 : 2),
        blockId: raw.id,
        keyPointCount: 0,
      };
      outlineMap.set(currentSectionId, sec);

      return {
        ...raw,
        sectionId: currentSectionId,
        autoImportanceScore: 0,
      };
    }

    // Score paragraph / list-item / table for key-point detection
    let score = 0;
    let chosenCategory: HighlightCategory | undefined;
    let chosenReason: string | undefined;
    let highestRuleWeight = 0;
    const matchedTerms: string[] = [];

    if (combinedText.length >= 35 && (combinedText.length <= 1500 || raw.kind === 'table')) {
      const scanText = combinedText.slice(0, 2500);
      for (const rule of PATTERN_RULES) {
        const match = scanText.match(rule.regex);
        if (match) {
          score += rule.weight;
          if (match[0]) matchedTerms.push(match[0]);
          if (rule.weight > highestRuleWeight) {
            highestRuleWeight = rule.weight;
            chosenCategory = rule.category;
            chosenReason = rule.reason;
          }
        }
      }

      // Bonus for explicit numeric materiality / percentages / standard citations
      if (/\b(\d+(?:[.,]\d+)?\s*%|\bVSA\s*\d{3}\b|Thông tư\s*\d+)/i.test(scanText)) {
        score += 16;
        if (!chosenCategory) {
          chosenCategory = 'definition';
          chosenReason = 'Chứa chỉ số định lượng, tỷ lệ hoặc dẫn chiếu chuẩn mực/văn bản pháp quy';
        }
      }

      // Bonus for structured financial tables with multiple rows
      if (raw.kind === 'table' && raw.rows && raw.rows.length >= 4) {
        score += 18;
        if (!chosenCategory) {
          chosenCategory = 'key-point';
          chosenReason = `Bảng dữ liệu / biểu mẫu trọng tâm (${raw.rows.length} dòng)`;
        }
      }

      // Bonus for concise, structured analytical statements
      if (wordsInBlock >= 14 && wordsInBlock <= 95 && /[:;]/.test(scanText)) {
        score += 8;
      }

      // Penalty for pure blank form placeholders like ".........." or "Ngày ... tháng ... năm"
      const dotRatio = (scanText.match(/\.{3,}|_{3,}/g) ?? []).join('').length / Math.max(1, scanText.length);
      if (dotRatio > 0.25 || /^Người thực hiện|^Người soát xét|^Ngày\s*\.\.\./i.test(cleanText)) {
        score = Math.max(0, score - 40);
      }
    }

    const clampedScore = Math.min(100, score);
    const isHighlighted = clampedScore >= 34 && chosenCategory !== undefined;

    if (isHighlighted) {
      const parentSec = outlineMap.get(currentSectionId);
      if (parentSec) {
        parentSec.keyPointCount += 1;
      }
    }

    return {
      ...raw,
      sectionId: currentSectionId,
      autoImportanceScore: clampedScore,
      autoCategory: isHighlighted ? chosenCategory : undefined,
      autoReason: isHighlighted ? chosenReason : undefined,
      matchedTerms: matchedTerms.length > 0 ? Array.from(new Set(matchedTerms)) : undefined,
    };
  });

  // Extract top auto takeaways (diverse, non-duplicate, high-signal)
  const candidateBlocks = blocks
    .filter((b) => b.autoImportanceScore >= 34 && b.autoCategory && b.kind !== 'heading')
    .sort((a, b) => b.autoImportanceScore - a.autoImportanceScore);

  const seenExcerpts = new Set<string>();
  const autoTakeaways: AutoTakeaway[] = [];

  for (const blk of candidateBlocks) {
    if (autoTakeaways.length >= 18) break;
    const rawContent =
      blk.kind === 'table' && blk.rows
        ? blk.rows
            .slice(0, 3)
            .map((r) => r.filter(Boolean).join(' — '))
            .filter(Boolean)
            .join(' | ')
        : blk.text;

    const normalized = rawContent.toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
    if (!normalized || seenExcerpts.has(normalized)) continue;
    seenExcerpts.add(normalized);

    const parentOutline = blk.sectionId ? outlineMap.get(blk.sectionId) : undefined;
    const excerpt = rawContent.length > 260 ? `${rawContent.slice(0, 257)}...` : rawContent;

    autoTakeaways.push({
      id: `takeaway-${blk.id}`,
      blockId: blk.id,
      category: blk.autoCategory ?? 'key-point',
      title: parentOutline ? parentOutline.title : 'Điểm trọng tâm trong tài liệu',
      excerpt,
      reason: blk.autoReason ?? 'Nội dung trọng tâm có mật độ thông tin cao',
      score: blk.autoImportanceScore,
    });
  }

  // Fallback: if document is short or unstructured and had < 3 rule matches, pick top substantive paragraphs
  if (autoTakeaways.length < 3) {
    const substantive = blocks
      .filter(
        (b) =>
          (b.kind === 'paragraph' || b.kind === 'list-item') &&
          b.text.length >= 60 &&
          b.text.length <= 600 &&
          !autoTakeaways.some((t) => t.blockId === b.id)
      )
      .slice(0, 4 - autoTakeaways.length);

    for (const blk of substantive) {
      blk.autoCategory = 'key-point';
      blk.autoImportanceScore = Math.max(blk.autoImportanceScore, 35);
      blk.autoReason = 'Luận điểm mở đầu / nội dung chính của văn bản';
      autoTakeaways.push({
        id: `takeaway-${blk.id}`,
        blockId: blk.id,
        category: 'key-point',
        title: 'Nội dung chính',
        excerpt: blk.text.length > 260 ? `${blk.text.slice(0, 257)}...` : blk.text,
        reason: 'Đoạn văn bản mang thông tin cốt lõi của tài liệu',
        score: blk.autoImportanceScore,
      });
    }
  }

  // Glossary scanning
  const fullText = fullCorpusParts.join('\n');
  const glossaryHits: GlossaryHit[] = [];

  for (const item of DOMAIN_GLOSSARY) {
    let count = 0;
    for (const alias of item.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
      const matches = fullText.match(regex);
      if (matches) count += matches.length;
    }
    if (count > 0) {
      glossaryHits.push({
        term: item.term,
        fullMeaning: item.fullMeaning,
        explanation: item.explanation,
        occurrences: count,
      });
    }
  }

  glossaryHits.sort((a, b) => b.occurrences - a.occurrences);

  const summaryStats = {
    headingCount: blocks.filter((b) => b.kind === 'heading' || b.kind === 'sheet-header').length,
    tableCount: blocks.filter((b) => b.kind === 'table').length,
    keyPointCount: blocks.filter((b) => b.autoCategory !== undefined).length,
    riskCount: blocks.filter((b) => b.autoCategory === 'risk-warning').length,
    procedureCount: blocks.filter((b) => b.autoCategory === 'procedure').length,
  };

  return {
    blocks,
    outline: Array.from(outlineMap.values()),
    autoTakeaways,
    glossaryHits,
    wordCount,
    summaryStats,
  };
}
