// server/index.ts
import express from "express";
import cors from "cors";
import helmet from "helmet";
import multer from "multer";
import fs2 from "node:fs/promises";
import os from "node:os";
import path3 from "node:path";

// server/parsers/documentParser.ts
import fs from "node:fs/promises";
import path2 from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import JSZip from "jszip";

// server/analyzer/insightEngine.ts
var DOMAIN_GLOSSARY = [
  {
    term: "CTKTM",
    aliases: ["CTKTM", "CTKTM-BCTC"],
    fullMeaning: "Ch\u01B0\u01A1ng tr\xECnh ki\u1EC3m to\xE1n m\u1EABu B\xE1o c\xE1o t\xE0i ch\xEDnh",
    explanation: "B\u1ED9 t\xE0i li\u1EC7u h\u01B0\u1EDBng d\u1EABn v\xE0 bi\u1EC3u m\u1EABu chu\u1EA9n do VACPA ban h\xE0nh \u0111\u1EC3 ki\u1EC3m to\xE1n vi\xEAn th\u1EF1c hi\u1EC7n ki\u1EC3m to\xE1n BCTC tu\xE2n th\u1EE7 Chu\u1EA9n m\u1EF1c ki\u1EC3m to\xE1n Vi\u1EC7t Nam."
  },
  {
    term: "BCTC",
    aliases: ["BCTC"],
    fullMeaning: "B\xE1o c\xE1o t\xE0i ch\xEDnh",
    explanation: "H\u1EC7 th\u1ED1ng b\xE1o c\xE1o ph\u1EA3n \xE1nh t\xECnh h\xECnh t\xE0i ch\xEDnh, k\u1EBFt qu\u1EA3 ho\u1EA1t \u0111\u1ED9ng kinh doanh v\xE0 l\u01B0u chuy\u1EC3n ti\u1EC1n t\u1EC7 c\u1EE7a doanh nghi\u1EC7p."
  },
  {
    term: "VSA",
    aliases: ["VSA", "CMKiT"],
    fullMeaning: "Chu\u1EA9n m\u1EF1c ki\u1EC3m to\xE1n Vi\u1EC7t Nam (Vietnamese Standards on Auditing)",
    explanation: "C\xE1c quy \u0111\u1ECBnh v\xE0 h\u01B0\u1EDBng d\u1EABn ngh\u1EC1 nghi\u1EC7p b\u1EAFt bu\u1ED9c ki\u1EC3m to\xE1n vi\xEAn ph\u1EA3i tu\xE2n th\u1EE7 khi th\u1EF1c hi\u1EC7n ki\u1EC3m to\xE1n."
  },
  {
    term: "KSNB",
    aliases: ["KSNB", "HT KSNB", "HTKSNB"],
    fullMeaning: "H\u1EC7 th\u1ED1ng Ki\u1EC3m so\xE1t n\u1ED9i b\u1ED9",
    explanation: "Quy tr\xECnh do Ban qu\u1EA3n tr\u1ECB, Ban gi\xE1m \u0111\u1ED1c thi\u1EBFt k\u1EBF v\xE0 v\u1EADn h\xE0nh nh\u1EB1m \u0111\u1EA3m b\u1EA3o \u0111\u1ED9 tin c\u1EADy c\u1EE7a BCTC, hi\u1EC7u qu\u1EA3 ho\u1EA1t \u0111\u1ED9ng v\xE0 tu\xE2n th\u1EE7 ph\xE1p lu\u1EADt."
  },
  {
    term: "KTV",
    aliases: ["KTV"],
    fullMeaning: "Ki\u1EC3m to\xE1n vi\xEAn",
    explanation: "Ng\u01B0\u1EDDi c\xF3 \u0111\u1EE7 ti\xEAu chu\u1EA9n chuy\xEAn m\xF4n th\u1EF1c hi\u1EC7n c\xE1c th\u1EE7 t\u1EE5c thu th\u1EADp b\u1EB1ng ch\u1EE9ng ki\u1EC3m to\xE1n v\xE0 \u0111\u01B0a ra \xFD ki\u1EBFn ki\u1EC3m to\xE1n."
  },
  {
    term: "BG\u0110 / BQT",
    aliases: ["BG\u0110", "BQT", "H\u0110QT"],
    fullMeaning: "Ban Gi\xE1m \u0111\u1ED1c / Ban Qu\u1EA3n tr\u1ECB / H\u1ED9i \u0111\u1ED3ng Qu\u1EA3n tr\u1ECB",
    explanation: "C\xE1c c\u1EA5p l\xE3nh \u0111\u1EA1o \u0111i\u1EC1u h\xE0nh v\xE0 gi\xE1m s\xE1t doanh nghi\u1EC7p \u0111\u01B0\u1EE3c ki\u1EC3m to\xE1n, ch\u1ECBu tr\xE1ch nhi\u1EC7m l\u1EADp v\xE0 tr\xECnh b\xE0y trung th\u1EF1c BCTC."
  },
  {
    term: "M\u1EE9c tr\u1ECDng y\u1EBFu (PM / OM / CTT)",
    aliases: ["m\u1EE9c tr\u1ECDng y\u1EBFu", "tr\u1ECDng y\u1EBFu th\u1EF1c hi\u1EC7n", "ng\u01B0\u1EE1ng sai s\xF3t"],
    fullMeaning: "Overall Materiality / Performance Materiality",
    explanation: "Ng\u01B0\u1EE1ng gi\xE1 tr\u1ECB m\xE0 n\u1EBFu sai s\xF3t v\u01B0\u1EE3t qu\xE1 m\u1EE9c n\xE0y (ri\xEAng l\u1EBB ho\u1EB7c t\u1ED5ng h\u1EE3p) c\xF3 th\u1EC3 l\xE0m thay \u0111\u1ED5i quy\u1EBFt \u0111\u1ECBnh kinh t\u1EBF c\u1EE7a ng\u01B0\u1EDDi s\u1EED d\u1EE5ng BCTC."
  },
  {
    term: "R\u1EE7i ro c\xF3 sai s\xF3t tr\u1ECDng y\u1EBFu (RoMM)",
    aliases: ["r\u1EE7i ro c\xF3 sai s\xF3t tr\u1ECDng y\u1EBFu", "r\u1EE7i ro gian l\u1EADn", "r\u1EE7i ro ti\u1EC1m t\xE0ng", "r\u1EE7i ro ki\u1EC3m so\xE1t"],
    fullMeaning: "Risk of Material Misstatement",
    explanation: "R\u1EE7i ro BCTC ch\u1EE9a \u0111\u1EF1ng sai s\xF3t tr\u1ECDng y\u1EBFu tr\u01B0\u1EDBc khi ki\u1EC3m to\xE1n, bao g\u1ED3m r\u1EE7i ro \u1EDF c\u1EA5p \u0111\u1ED9 BCTC v\xE0 c\u1EA5p \u0111\u1ED9 c\u01A1 s\u1EDF d\u1EABn li\u1EC7u."
  },
  {
    term: "C\u01A1 s\u1EDF d\u1EABn li\u1EC7u (CSDL)",
    aliases: ["c\u01A1 s\u1EDF d\u1EABn li\u1EC7u", "CSDL", "Hi\u1EC7n h\u1EEFu", "\u0110\u1EA7y \u0111\u1EE7", "\u0110\xE1nh gi\xE1", "Quy\u1EC1n v\xE0 ngh\u0129a v\u1EE5"],
    fullMeaning: "Financial Statement Assertions",
    explanation: "C\xE1c kh\u1EB3ng \u0111\u1ECBnh c\u1EE7a Ban Gi\xE1m \u0111\u1ED1c v\u1EC1 c\xE1c kho\u1EA3n m\u1EE5c tr\xEAn BCTC (Hi\u1EC7n h\u1EEFu, \u0110\u1EA7y \u0111\u1EE7, Quy\u1EC1n & Ngh\u0129a v\u1EE5, \u0110\xE1nh gi\xE1 & Ph\xE2n b\u1ED5, Tr\xECnh b\xE0y & Thuy\u1EBFt minh)."
  },
  {
    term: "VACPA",
    aliases: ["VACPA"],
    fullMeaning: "H\u1ED9i Ki\u1EC3m to\xE1n vi\xEAn h\xE0nh ngh\u1EC1 Vi\u1EC7t Nam",
    explanation: "T\u1ED5 ch\u1EE9c ngh\u1EC1 nghi\u1EC7p chuy\xEAn m\xF4n v\u1EC1 k\u1EBF to\xE1n, ki\u1EC3m to\xE1n t\u1EA1i Vi\u1EC7t Nam, \u0111\u01A1n v\u1ECB c\u1EADp nh\u1EADt v\xE0 ban h\xE0nh CTKTM."
  },
  {
    term: "BCKQHDKD",
    aliases: ["BCKQHDKD", "KQKD"],
    fullMeaning: "B\xE1o c\xE1o k\u1EBFt qu\u1EA3 ho\u1EA1t \u0111\u1ED9ng kinh doanh",
    explanation: "B\xE1o c\xE1o t\u1ED5ng h\u1EE3p doanh thu, chi ph\xED v\xE0 l\u1EE3i nhu\u1EADn c\u1EE7a doanh nghi\u1EC7p trong m\u1ED9t k\u1EF3 k\u1EBF to\xE1n."
  },
  {
    term: "BC\u0110KT",
    aliases: ["BC\u0110KT", "C\u0110KT"],
    fullMeaning: "B\u1EA3ng c\xE2n \u0111\u1ED1i k\u1EBF to\xE1n",
    explanation: "B\xE1o c\xE1o ph\u1EA3n \xE1nh t\u1ED5ng qu\xE1t to\xE0n b\u1ED9 gi\xE1 tr\u1ECB t\xE0i s\u1EA3n hi\u1EC7n c\xF3 v\xE0 ngu\u1ED3n h\xECnh th\xE0nh t\xE0i s\u1EA3n \u0111\xF3 t\u1EA1i m\u1ED9t th\u1EDDi \u0111i\u1EC3m nh\u1EA5t \u0111\u1ECBnh."
  },
  {
    term: "KSCL",
    aliases: ["KSCL"],
    fullMeaning: "Ki\u1EC3m so\xE1t ch\u1EA5t l\u01B0\u1EE3ng cu\u1ED9c ki\u1EC3m to\xE1n",
    explanation: "Quy tr\xECnh so\xE1t x\xE9t \u0111\u1ED9c l\u1EADp nh\u1EB1m \u0111\u1EA3m b\u1EA3o h\u1ED3 s\u01A1 ki\u1EC3m to\xE1n \u0111\u1EA7y \u0111\u1EE7 b\u1EB1ng ch\u1EE9ng th\xEDch h\u1EE3p tr\u01B0\u1EDBc khi ph\xE1t h\xE0nh b\xE1o c\xE1o."
  }
];
var PATTERN_RULES = [
  {
    category: "risk-warning",
    weight: 34,
    reason: "C\u1EA3nh b\xE1o r\u1EE7i ro, gian l\u1EADn ho\u1EB7c sai s\xF3t tr\u1ECDng y\u1EBFu c\u1EA7n \u0111\u1EB7c bi\u1EC7t ch\xFA \xFD",
    regex: /\b(lưu ý quan trọng|cảnh báo|rủi ro gian lận|sai sót trọng yếu|nghi ngờ|bất thường|không tuân thủ|ngoại trừ|trọng yếu|hoạt động liên tục|xung đột lợi ích|bên liên quan)\b/i
  },
  {
    category: "risk-warning",
    weight: 24,
    reason: "\u0110i\u1EC3m l\u01B0u \xFD ho\u1EB7c \u0111i\u1EC1u ki\u1EC7n r\xE0ng bu\u1ED9c b\u1EAFt bu\u1ED9c",
    regex: /^(lưu ý|chú ý|quan trọng|cảnh báo)\s*[:\-]/i
  },
  {
    category: "key-point",
    weight: 32,
    reason: "M\u1EE5c ti\xEAu c\u1ED1t l\xF5i, k\u1EBFt lu\u1EADn ho\u1EB7c t\u1ED5ng h\u1EE3p tr\u1ECDng t\xE2m c\u1EE7a t\xE0i li\u1EC7u",
    regex: /\b(mục tiêu|kết luận|tóm tắt|trọng tâm|nguyên tắc chung|kết quả đạt được|ý kiến kiểm toán|tổng hợp kết quả|điểm chính)\b/i
  },
  {
    category: "procedure",
    weight: 28,
    reason: "Th\u1EE7 t\u1EE5c th\u1EF1c hi\u1EC7n, y\xEAu c\u1EA7u b\u1EAFt bu\u1ED9c ho\u1EB7c b\u01B0\u1EDBc ki\u1EC3m tra c\u1EE5 th\u1EC3",
    regex: /\b(bắt buộc|phải thực hiện|thủ tục kiểm toán|kiểm tra chi tiết|thử nghiệm kiểm soát|xác nhận bên thứ ba|đối chiếu|thu thập bằng chứng|soát xét|yêu cầu đối với)\b/i
  },
  {
    category: "definition",
    weight: 26,
    reason: "C\u0103n c\u1EE9 ph\xE1p l\xFD, chu\u1EA9n m\u1EF1c ho\u1EB7c \u0111\u1ECBnh ngh\u0129a kh\xE1i ni\u1EC7m n\u1EC1n t\u1EA3ng",
    regex: /\b(chuẩn mực|thông tư|nghị định|luật kiểm toán|VSA\s*\d+|được hiểu là|là việc|định nghĩa|căn cứ theo|quy định tại)\b/i
  }
];
var HEADING_PATTERNS = [
  { regex: /^(PHẦN|CHƯƠNG)\s+[IVXLC\d]+\b/i, level: 1 },
  { regex: /^[IVXLC]+\.\s+[A-ZÀ-ỸĐ]/u, level: 1 },
  { regex: /^(MỤC TIÊU|KẾT LUẬN|THỦ TỤC KIỂM TOÁN|CƠ SỞ DẪN LIỆU|LƯU Ý|HƯỚNG DẪN THỰC HIỆN|PHẠM VI ÁP DỤNG|NỘI DUNG CHÍNH)\b[:.]?$/iu, level: 2 },
  { regex: /^\d+\.\s+[A-ZÀ-ỸĐ]/u, level: 2 },
  { regex: /^\d+\.\d+\.?\s+\S+/u, level: 3 },
  { regex: /^[A-Z]\.\s+[A-ZÀ-ỸĐ]/u, level: 2 }
];
function detectHeadingLevel(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 160) return void 0;
  for (const rule of HEADING_PATTERNS) {
    if (rule.regex.test(trimmed)) {
      return rule.level;
    }
  }
  const isPureAnswerSequence = /^[A-D\s]+$/.test(trimmed);
  const lettersOnly = trimmed.replace(/[^a-zA-ZÀ-ỹĐđ]/g, "");
  const hasMultipleWords = /\s+/.test(trimmed);
  const isExplicitSingleWordHeading = /^(ĐÁP ÁN|MỤC TIÊU|KẾT LUẬN|LƯU Ý|PHỤ LỤC|TỔNG HỢP|BÀI LÀM|HƯỚNG DẪN)\b/i.test(
    trimmed
  );
  if (!isPureAnswerSequence && (hasMultipleWords || isExplicitSingleWordHeading) && lettersOnly.length >= 6 && trimmed.length <= 110 && lettersOnly === lettersOnly.toUpperCase() && !/[.;,]$/.test(trimmed)) {
    return 2;
  }
  return void 0;
}
function analyzeAndEnrichBlocks(rawBlocks) {
  let currentSectionId = "sec-root";
  const outlineMap = /* @__PURE__ */ new Map();
  let wordCount = 0;
  const fullCorpusParts = [];
  const blocks = rawBlocks.map((raw) => {
    if (raw.kind === "page-break") {
      return {
        ...raw,
        sectionId: currentSectionId,
        autoImportanceScore: 0
      };
    }
    const cleanText = raw.text.trim();
    const rowText = raw.rows ? raw.rows.map((r) => r.join(" ")).join(" ") : "";
    const combinedText = `${cleanText} ${rowText}`.trim();
    fullCorpusParts.push(combinedText);
    const wordsInBlock = combinedText ? combinedText.split(/\s+/).length : 0;
    wordCount += wordsInBlock;
    if (raw.kind === "heading" || raw.kind === "sheet-header") {
      currentSectionId = `sec-${raw.id}`;
      const sec = {
        id: currentSectionId,
        title: cleanText.slice(0, 120),
        level: raw.level ?? (raw.kind === "sheet-header" ? 1 : 2),
        blockId: raw.id,
        keyPointCount: 0
      };
      outlineMap.set(currentSectionId, sec);
      return {
        ...raw,
        sectionId: currentSectionId,
        autoImportanceScore: 0
      };
    }
    let score = 0;
    let chosenCategory;
    let chosenReason;
    let highestRuleWeight = 0;
    const matchedTerms = [];
    if (combinedText.length >= 35 && (combinedText.length <= 1500 || raw.kind === "table")) {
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
      if (/\b(\d+(?:[.,]\d+)?\s*%|\bVSA\s*\d{3}\b|Thông tư\s*\d+)/i.test(scanText)) {
        score += 16;
        if (!chosenCategory) {
          chosenCategory = "definition";
          chosenReason = "Ch\u1EE9a ch\u1EC9 s\u1ED1 \u0111\u1ECBnh l\u01B0\u1EE3ng, t\u1EF7 l\u1EC7 ho\u1EB7c d\u1EABn chi\u1EBFu chu\u1EA9n m\u1EF1c/v\u0103n b\u1EA3n ph\xE1p quy";
        }
      }
      if (raw.kind === "table" && raw.rows && raw.rows.length >= 4) {
        score += 18;
        if (!chosenCategory) {
          chosenCategory = "key-point";
          chosenReason = `B\u1EA3ng d\u1EEF li\u1EC7u / bi\u1EC3u m\u1EABu tr\u1ECDng t\xE2m (${raw.rows.length} d\xF2ng)`;
        }
      }
      if (wordsInBlock >= 14 && wordsInBlock <= 95 && /[:;]/.test(scanText)) {
        score += 8;
      }
      const dotRatio = (scanText.match(/\.{3,}|_{3,}/g) ?? []).join("").length / Math.max(1, scanText.length);
      if (dotRatio > 0.25 || /^Người thực hiện|^Người soát xét|^Ngày\s*\.\.\./i.test(cleanText)) {
        score = Math.max(0, score - 40);
      }
    }
    const clampedScore = Math.min(100, score);
    const isHighlighted = clampedScore >= 34 && chosenCategory !== void 0;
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
      autoCategory: isHighlighted ? chosenCategory : void 0,
      autoReason: isHighlighted ? chosenReason : void 0,
      matchedTerms: matchedTerms.length > 0 ? Array.from(new Set(matchedTerms)) : void 0
    };
  });
  const candidateBlocks = blocks.filter((b) => b.autoImportanceScore >= 34 && b.autoCategory && b.kind !== "heading").sort((a, b) => b.autoImportanceScore - a.autoImportanceScore);
  const seenExcerpts = /* @__PURE__ */ new Set();
  const autoTakeaways = [];
  for (const blk of candidateBlocks) {
    if (autoTakeaways.length >= 18) break;
    const rawContent = blk.kind === "table" && blk.rows ? blk.rows.slice(0, 3).map((r) => r.filter(Boolean).join(" \u2014 ")).filter(Boolean).join(" | ") : blk.text;
    const normalized = rawContent.toLowerCase().replace(/\s+/g, " ").slice(0, 80);
    if (!normalized || seenExcerpts.has(normalized)) continue;
    seenExcerpts.add(normalized);
    const parentOutline = blk.sectionId ? outlineMap.get(blk.sectionId) : void 0;
    const excerpt = rawContent.length > 260 ? `${rawContent.slice(0, 257)}...` : rawContent;
    autoTakeaways.push({
      id: `takeaway-${blk.id}`,
      blockId: blk.id,
      category: blk.autoCategory ?? "key-point",
      title: parentOutline ? parentOutline.title : "\u0110i\u1EC3m tr\u1ECDng t\xE2m trong t\xE0i li\u1EC7u",
      excerpt,
      reason: blk.autoReason ?? "N\u1ED9i dung tr\u1ECDng t\xE2m c\xF3 m\u1EADt \u0111\u1ED9 th\xF4ng tin cao",
      score: blk.autoImportanceScore
    });
  }
  if (autoTakeaways.length < 3) {
    const substantive = blocks.filter(
      (b) => (b.kind === "paragraph" || b.kind === "list-item") && b.text.length >= 60 && b.text.length <= 600 && !autoTakeaways.some((t) => t.blockId === b.id)
    ).slice(0, 4 - autoTakeaways.length);
    for (const blk of substantive) {
      blk.autoCategory = "key-point";
      blk.autoImportanceScore = Math.max(blk.autoImportanceScore, 35);
      blk.autoReason = "Lu\u1EADn \u0111i\u1EC3m m\u1EDF \u0111\u1EA7u / n\u1ED9i dung ch\xEDnh c\u1EE7a v\u0103n b\u1EA3n";
      autoTakeaways.push({
        id: `takeaway-${blk.id}`,
        blockId: blk.id,
        category: "key-point",
        title: "N\u1ED9i dung ch\xEDnh",
        excerpt: blk.text.length > 260 ? `${blk.text.slice(0, 257)}...` : blk.text,
        reason: "\u0110o\u1EA1n v\u0103n b\u1EA3n mang th\xF4ng tin c\u1ED1t l\xF5i c\u1EE7a t\xE0i li\u1EC7u",
        score: blk.autoImportanceScore
      });
    }
  }
  const fullText = fullCorpusParts.join("\n");
  const glossaryHits = [];
  for (const item of DOMAIN_GLOSSARY) {
    let count = 0;
    for (const alias of item.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escaped}\\b`, "gi");
      const matches = fullText.match(regex);
      if (matches) count += matches.length;
    }
    if (count > 0) {
      glossaryHits.push({
        term: item.term,
        fullMeaning: item.fullMeaning,
        explanation: item.explanation,
        occurrences: count
      });
    }
  }
  glossaryHits.sort((a, b) => b.occurrences - a.occurrences);
  const summaryStats = {
    headingCount: blocks.filter((b) => b.kind === "heading" || b.kind === "sheet-header").length,
    tableCount: blocks.filter((b) => b.kind === "table").length,
    keyPointCount: blocks.filter((b) => b.autoCategory !== void 0).length,
    riskCount: blocks.filter((b) => b.autoCategory === "risk-warning").length,
    procedureCount: blocks.filter((b) => b.autoCategory === "procedure").length
  };
  return {
    blocks,
    outline: Array.from(outlineMap.values()),
    autoTakeaways,
    glossaryHits,
    wordCount,
    summaryStats
  };
}

// server/ai/aiService.ts
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
var PROVIDER_DEFS = [
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    modelName: "gemini-3.8-flash",
    tierLabel: "Google AI Studio \xB7 Mi\u1EC5n ph\xED",
    description: "\u0110\u1EDDi m\u1EDBi nh\u1EA5t c\xE2n b\u1EB1ng t\u1ED1c \u0111\u1ED9, ng\u1EEF c\u1EA3nh d\xE0i & Google Search ngu\u1ED3n uy t\xEDn.",
    envVarName: "GEMINI_API_KEY",
    supportsWebSearch: true,
    maxChars: 12e4
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    modelName: "gemini-4-hydrogen",
    tierLabel: "Google AI Studio \xB7 Gemini 4 Free",
    description: "Th\u1EBF h\u1EC7 Gemini 4 \u0111\u1EA7u ti\xEAn c\xF3 b\u1EA3n mi\u1EC5n ph\xED, h\u1ED7 tr\u1EE3 Google Search.",
    envVarName: "GEMINI_API_KEY",
    supportsWebSearch: true,
    maxChars: 12e4
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    modelName: "gemini-3.5-flash-lite",
    tierLabel: "Google AI Studio \xB7 Si\xEAu nh\u1EB9 Free",
    description: "R\u1EA5t nhanh, ph\xF9 h\u1EE3p t\xF3m t\u1EAFt v\xE0 tra c\u1EE9u nhanh h\u1EA1n m\u1EE9c cao.",
    envVarName: "GEMINI_API_KEY",
    supportsWebSearch: true,
    maxChars: 12e4
  },
  {
    id: "groq-qwen3.8",
    label: "Qwen 3.8 27B (Groq)",
    modelName: "qwen/qwen3.8-27b",
    tierLabel: "Groq \xB7 Si\xEAu t\u1ED1c Free",
    description: "Ph\u1EA3n h\u1ED3i t\u1EE9c th\xEC tr\xEAn ph\u1EA7n c\u1EE9ng LPU, r\u1EA5t m\u01B0\u1EE3t v\u1EDBi ti\u1EBFng Vi\u1EC7t.",
    envVarName: "GROQ_API_KEY",
    supportsWebSearch: false,
    maxChars: 45e3,
    endpoint: "https://api.groq.com/openai/v1/chat/completions"
  },
  {
    id: "groq-gpt-oss-120b",
    label: "GPT-OSS 120B (Groq)",
    modelName: "openai/gpt-oss-120b",
    tierLabel: "Groq \xB7 Flagship Free",
    description: "M\xF4 h\xECnh 120B t\u1ED1c \u0111\u1ED9 cao tr\xEAn Groq free tier.",
    envVarName: "GROQ_API_KEY",
    supportsWebSearch: false,
    maxChars: 45e3,
    endpoint: "https://api.groq.com/openai/v1/chat/completions"
  },
  {
    id: "cerebras-gpt-oss-120b",
    label: "GPT-OSS 120B (Cerebras)",
    modelName: "gpt-oss-120b",
    tierLabel: "Cerebras \xB7 ~1M token/ng\xE0y",
    description: "Throughput c\u1EF1c l\u1EDBn tr\xEAn Cerebras free tier.",
    envVarName: "CEREBRAS_API_KEY",
    supportsWebSearch: false,
    maxChars: 45e3,
    endpoint: "https://api.cerebras.ai/v1/chat/completions"
  },
  {
    id: "openrouter-free",
    label: "OpenRouter Auto Free",
    modelName: "openrouter/free",
    tierLabel: "OpenRouter \xB7 T\u1EF1 xoay Free",
    description: "T\u1EF1 ch\u1ECDn model mi\u1EC5n ph\xED m\u1EA1nh nh\u1EA5t \u0111ang ho\u1EA1t \u0111\u1ED9ng tr\xEAn OpenRouter.",
    envVarName: "OPENROUTER_API_KEY",
    supportsWebSearch: false,
    maxChars: 6e4,
    endpoint: "https://openrouter.ai/api/v1/chat/completions"
  },
  {
    id: "openrouter-nemotron-ultra",
    label: "Nemotron 3 Ultra 550B",
    modelName: "nvidia/nemotron-3-ultra-550b-a55b:free",
    tierLabel: "OpenRouter \xB7 1M ctx Free",
    description: "NVIDIA 550B mi\u1EC5n ph\xED v\u1EDBi c\u1EEDa s\u1ED5 ng\u1EEF c\u1EA3nh 1M token cho t\xE0i li\u1EC7u d\xE0i.",
    envVarName: "OPENROUTER_API_KEY",
    supportsWebSearch: false,
    maxChars: 1e5,
    endpoint: "https://openrouter.ai/api/v1/chat/completions"
  },
  {
    id: "mistral-large",
    label: "Mistral Large Latest",
    modelName: "mistral-large-latest",
    tierLabel: "Mistral Studio \xB7 Free mode",
    description: "M\xF4 h\xECnh flagship c\u1EE7a Mistral Studio \u1EDF ch\u1EBF \u0111\u1ED9 mi\u1EC5n ph\xED.",
    envVarName: "MISTRAL_API_KEY",
    supportsWebSearch: false,
    maxChars: 6e4,
    endpoint: "https://api.mistral.ai/v1/chat/completions"
  },
  {
    id: "ollama-local",
    label: "Ollama Local",
    modelName: "qwen3:8b",
    tierLabel: "Offline \xB7 Kh\xF4ng c\u1EA7n key",
    description: "Ch\u1EA1y c\u1EE5c b\u1ED9 ho\xE0n to\xE0n tr\xEAn m\xE1y t\xEDnh c\xE1 nh\xE2n.",
    envVarName: "OLLAMA_URL",
    supportsWebSearch: false,
    maxChars: 45e3
  }
];
var localEnvSnapshot = /* @__PURE__ */ new Map();
function reloadLocalEnv() {
  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    return;
  }
  const candidates = [".env", ".env.local"];
  const foundKeys = /* @__PURE__ */ new Map();
  for (const file of candidates) {
    const fullPath = path.resolve(process.cwd(), file);
    if (!existsSync(fullPath)) continue;
    try {
      const content = readFileSync(fullPath, "utf-8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'")) {
          val = val.slice(1, -1);
        }
        if (key) {
          foundKeys.set(key, val);
        }
      }
    } catch {
    }
  }
  for (const [key, val] of foundKeys.entries()) {
    const prev = localEnvSnapshot.get(key);
    if (process.env[key] === void 0 || process.env[key] === prev || prev !== void 0) {
      process.env[key] = val;
      localEnvSnapshot.set(key, val);
    }
  }
}
function normalizeProviderId(raw) {
  if (!raw) return "gemini-3.8-flash";
  const match = PROVIDER_DEFS.find((p) => p.id === raw);
  return match ? match.id : "gemini-3.8-flash";
}
function getKeyForProvider(provider) {
  if (provider === "ollama-local") {
    return process.env.OLLAMA_ENABLED === "true" ? "local" : void 0;
  }
  const meta = PROVIDER_DEFS.find((p) => p.id === provider);
  if (!meta) return void 0;
  if (meta.envVarName === "GEMINI_API_KEY") {
    const key2 = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
    return key2 || void 0;
  }
  const key = (process.env[meta.envVarName] || "").trim();
  return key || void 0;
}
function listAIProviders() {
  reloadLocalEnv();
  const ollamaModel = (process.env.OLLAMA_MODEL || "").trim() || "qwen3:8b";
  return PROVIDER_DEFS.map((p) => ({
    id: p.id,
    label: p.label,
    modelName: p.id === "ollama-local" ? ollamaModel : p.modelName,
    tierLabel: p.tierLabel,
    description: p.description,
    envVarName: p.envVarName,
    supportsWebSearch: p.supportsWebSearch,
    configured: Boolean(getKeyForProvider(p.id))
  }));
}
function requireKeyOrThrow(provider) {
  const key = getKeyForProvider(provider);
  if (key) return key;
  const meta = PROVIDER_DEFS.find((p) => p.id === provider);
  const envName = meta?.envVarName ?? "GEMINI_API_KEY";
  throw new Error(
    `Ch\u01B0a \u0111i\u1EC1n ${envName} trong file .env (th\u01B0 m\u1EE5c reader/.env) ho\u1EB7c Environment Variables tr\xEAn Vercel.`
  );
}
function stripThinkingTags(raw) {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}
function formatSingleDocumentBlocks(blocks, maxChars, collectIds) {
  const lines = [];
  let totalChars = 0;
  let truncated = false;
  for (const blk of blocks) {
    if (blk.kind === "page-break") continue;
    let text = (blk.text ?? "").trim();
    if (blk.kind === "table" && blk.rows && blk.rows.length > 0) {
      text = blk.rows.slice(0, 40).map((r) => r.filter(Boolean).join(" | ")).filter(Boolean).join("\n");
    } else if (!text && blk.rows && blk.rows.length > 0) {
      text = blk.rows.slice(0, 30).map((r) => r.filter(Boolean).join(" | ")).filter(Boolean).join("\n");
    }
    if (!text) continue;
    const entry = `[${blk.id}] ${text}`;
    if (totalChars + entry.length > maxChars) {
      const remaining = maxChars - totalChars;
      if (remaining > 200) {
        lines.push(`${entry.slice(0, remaining)}...`);
        collectIds?.add(blk.id);
      }
      truncated = true;
      break;
    }
    lines.push(entry);
    collectIds?.add(blk.id);
    totalChars += entry.length + 2;
  }
  return { body: lines.join("\n\n"), truncated };
}
function buildMultiDocumentContext(docs, maxChars) {
  const validBlockIds = /* @__PURE__ */ new Set();
  if (docs.length === 1) {
    const res = formatSingleDocumentBlocks(docs[0].blocks, maxChars, validBlockIds);
    return {
      context: `T\xEAn t\xE0i li\u1EC7u: ${docs[0].fileName}

${res.body}`,
      validBlockIds,
      truncated: res.truncated
    };
  }
  const perDocBudget = Math.max(4e3, Math.floor(maxChars / docs.length));
  const sections = [];
  let anyTruncated = false;
  docs.forEach((doc, i) => {
    const res = formatSingleDocumentBlocks(
      doc.blocks,
      perDocBudget,
      i === 0 ? validBlockIds : void 0
    );
    if (res.truncated) anyTruncated = true;
    sections.push(`=== T\xC0I LI\u1EC6U ${i + 1}: ${doc.fileName} ===

${res.body}`);
  });
  return {
    context: sections.join("\n\n---\n\n"),
    validBlockIds,
    truncated: anyTruncated
  };
}
function buildConversationPayload(req, groundingMode, supportsWebSearch, context, docCount, truncated) {
  const truncNote = truncated ? "\n(L\u01B0u \xFD: T\xE0i li\u1EC7u r\u1EA5t d\xE0i n\xEAn n\u1ED9i dung g\u1EEDi ph\xE2n t\xEDch \u0111\xE3 \u0111\u01B0\u1EE3c r\xFAt g\u1ECDn m\u1ED9t ph\u1EA7n.)" : "";
  if (req.action === "auto-frame") {
    return {
      system: 'B\u1EA1n l\xE0 chuy\xEAn gia ph\xE2n t\xEDch t\xE0i li\u1EC7u. Nhi\u1EC7m v\u1EE5: ch\u1ECDn ra 3 \u0111\u1EBFn 8 \u0111o\u1EA1n quan tr\u1ECDng nh\u1EA5t (d\u1EF1a v\xE0o m\xE3 \u0111o\u1EA1n [blk-X] c\xF3 trong t\xE0i li\u1EC7u t\u1EA3i l\xEAn) \u0111\u1EC3 \u0111\xF3ng khung highlight cho ng\u01B0\u1EDDi \u0111\u1ECDc. CH\u1EC8 d\u1EF1a v\xE0o n\u1ED9i dung t\xE0i li\u1EC7u. B\u1EAET BU\u1ED8C ch\u1EC9 tr\u1EA3 v\u1EC1 JSON h\u1EE3p l\u1EC7 theo \u0111\xFAng schema, kh\xF4ng gi\u1EA3i th\xEDch ngo\xE0i JSON: {"summary":"t\xF3m t\u1EAFt ng\u1EAFn 2-3 c\xE2u b\u1EB1ng ti\u1EBFng Vi\u1EC7t","highlights":[{"blockId":"blk-X","reason":"l\xFD do ng\u1EAFn g\u1ECDn d\u01B0\u1EDBi 20 t\u1EEB"}]}',
      turns: [
        {
          role: "user",
          content: `H\xE3y ph\xE2n t\xEDch t\xE0i li\u1EC7u sau v\xE0 ch\u1ECDn c\xE1c \u0111o\u1EA1n c\u1ED1t l\xF5i nh\u1EA5t c\u1EA7n \u0111\xF3ng khung highlight.${truncNote}

${context}`
        }
      ]
    };
  }
  const useWeb = groundingMode === "with-web-sources";
  const multiDocNote = docCount > 1 ? `Ng\u01B0\u1EDDi d\xF9ng \u0111ang m\u1EDF ${docCount} t\xE0i li\u1EC7u c\xF9ng l\xFAc. Khi tr\u1EA3 l\u1EDDi ho\u1EB7c so s\xE1nh, h\xE3y n\xEAu r\xF5 th\xF4ng tin n\u1EB1m \u1EDF t\xE0i li\u1EC7u n\xE0o.` : "";
  const systemPrompt = [
    useWeb ? [
      "B\u1EA1n l\xE0 tr\u1EE3 l\xFD nghi\xEAn c\u1EE9u v\xE0 \u0111\u1ECDc hi\u1EC3u t\xE0i li\u1EC7u ti\u1EBFng Vi\u1EC7t.",
      supportsWebSearch ? "T\xE0i li\u1EC7u t\u1EA3i l\xEAn l\xE0 ngu\u1ED3n ng\u1EEF c\u1EA3nh ch\xEDnh; b\u1EA1n \u0111\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng Google Search \u0111\u1EC3 tra c\u1EE9u v\xE0 \u0111\u1ED1i chi\u1EBFu th\xEAm c\xE1c ngu\u1ED3n uy t\xEDn b\xEAn ngo\xE0i." : "T\xE0i li\u1EC7u t\u1EA3i l\xEAn l\xE0 ngu\u1ED3n ng\u1EEF c\u1EA3nh ch\xEDnh; h\xE3y b\u1ED5 sung b\u1ED1i c\u1EA3nh t\u1EEB ki\u1EBFn th\u1EE9c chuy\xEAn m\xF4n \u0111\xE1ng tin c\u1EADy khi c\u1EA7n, v\xE0 l\u01B0u \xFD r\u1EB1ng model n\xE0y kh\xF4ng t\u1EF1 truy c\u1EADp web tr\u1EF1c ti\u1EBFp.",
      "\u01AFu ti\xEAn ngu\u1ED3n ch\xEDnh th\u1EE9c nh\u01B0 c\u1ED5ng th\xF4ng tin ch\xEDnh ph\u1EE7, v\u0103n b\u1EA3n quy ph\u1EA1m ph\xE1p lu\u1EADt, chu\u1EA9n m\u1EF1c ngh\u1EC1 nghi\u1EC7p ho\u1EB7c t\u1ED5 ch\u1EE9c h\u1ECDc thu\u1EADt.",
      "Tr\xECnh b\xE0y m\u1EA1ch l\u1EA1c, ng\u1EAFn g\u1ECDn b\u1EB1ng ti\u1EBFng Vi\u1EC7t (\u01B0u ti\xEAn g\u1EA1ch \u0111\u1EA7u d\xF2ng). Ph\xE2n t\xE1ch r\xF5 ph\u1EA7n **T\u1EEB t\xE0i li\u1EC7u** v\xE0 ph\u1EA7n **T\u1EEB ngu\u1ED3n uy t\xEDn b\xEAn ngo\xE0i**."
    ].join(" ") : [
      "B\u1EA1n l\xE0 tr\u1EE3 l\xFD \u0111\u1ECDc hi\u1EC3u t\xE0i li\u1EC7u ti\u1EBFng Vi\u1EC7t ho\u1EA1t \u0111\u1ED9ng nghi\xEAm ng\u1EB7t \u1EDF ch\u1EBF \u0111\u1ED9 N\u1ED8I B\u1ED8 T\xC0I LI\u1EC6U.",
      "CH\u1EC8 \u0111\u01B0\u1EE3c tr\u1EA3 l\u1EDDi d\u1EF1a tr\xEAn th\xF4ng tin xu\u1EA5t hi\u1EC7n tr\u1EF1c ti\u1EBFp trong n\u1ED9i dung t\xE0i li\u1EC7u t\u1EA3i l\xEAn. Tuy\u1EC7t \u0111\u1ED1i KH\xD4NG s\u1EED d\u1EE5ng ki\u1EBFn th\u1EE9c b\xEAn ngo\xE0i hay suy di\u1EC5n th\xEAm ngo\xE0i v\u0103n b\u1EA3n.",
      'N\u1EBFu t\xE0i li\u1EC7u kh\xF4ng \u0111\u1EC1 c\u1EADp ho\u1EB7c kh\xF4ng \u0111\u1EE7 c\u0103n c\u1EE9 \u0111\u1EC3 tr\u1EA3 l\u1EDDi, h\xE3y n\xEAu r\xF5: "T\xE0i li\u1EC7u t\u1EA3i l\xEAn kh\xF4ng \u0111\u1EC1 c\u1EADp \u0111\u1EBFn th\xF4ng tin n\xE0y." v\xE0 g\u1EE3i \xFD ng\u01B0\u1EDDi d\xF9ng b\u1EADt ch\u1EBF \u0111\u1ED9 "K\xE8m ngu\u1ED3n uy t\xEDn" n\u1EBFu c\u1EA7n tra c\u1EE9u th\xEAm b\xEAn ngo\xE0i.',
      "Tr\u1EA3 l\u1EDDi tr\u1EF1c ti\u1EBFp v\xE0o tr\u1ECDng t\xE2m, ng\u1EAFn g\u1ECDn, d\xF9ng g\u1EA1ch \u0111\u1EA7u d\xF2ng r\xF5 r\xE0ng, d\u1EC5 \u0111\u1ECDc."
    ].join(" "),
    multiDocNote
  ].filter(Boolean).join(" ");
  let currentUserMsg;
  if (req.action === "summarize") {
    const webClause = useWeb ? " \u0110\u1ED3ng th\u1EDDi ki\u1EC3m ch\u1EE9ng v\xE0 b\u1ED5 sung b\u1ED1i c\u1EA3nh t\u1EEB ngu\u1ED3n uy t\xEDn n\u1EBFu c\u1EA7n thi\u1EBFt." : "";
    currentUserMsg = `H\xE3y t\xF3m t\u1EAFt c\xE1c \u0111i\u1EC3m ch\xEDnh c\u1ED1t l\xF5i, m\u1EE5c ti\xEAu/k\u1EBFt lu\u1EADn v\xE0 c\xE1c l\u01B0u \xFD quan tr\u1ECDng c\u1EE7a t\xE0i li\u1EC7u b\u1EB1ng ti\u1EBFng Vi\u1EC7t.${webClause}`;
  } else if (req.action === "explain-selection") {
    const selected = (req.selectedText ?? "").trim();
    const webClause = useWeb ? " C\xF3 th\u1EC3 tra c\u1EE9u th\xEAm v\u0103n b\u1EA3n/ngu\u1ED3n uy t\xEDn \u0111\u1EC3 l\xE0m r\xF5 thu\u1EADt ng\u1EEF ho\u1EB7c c\u0103n c\u1EE9 li\xEAn quan." : "";
    currentUserMsg = `H\xE3y gi\u1EA3i th\xEDch ng\u1EAFn g\u1ECDn, d\u1EC5 hi\u1EC3u \u0111o\u1EA1n tr\xEDch sau trong ng\u1EEF c\u1EA3nh c\u1EE7a t\xE0i li\u1EC7u, n\xEAu r\xF5 \xFD ngh\u0129a ch\xEDnh v\xE0 \u0111i\u1EC3m c\u1EA7n l\u01B0u \xFD.${webClause}

\u0110O\u1EA0N TR\xCDCH:
"${selected}"`;
  } else {
    currentUserMsg = (req.question ?? "").trim() || "H\xE3y n\xEAu nh\u1EEFng \u0111i\u1EC3m quan tr\u1ECDng nh\u1EA5t c\u1EE7a t\xE0i li\u1EC7u n\xE0y.";
  }
  const sanitizedHistory = (req.history ?? []).filter(
    (h) => (h.role === "user" || h.role === "assistant") && typeof h.content === "string" && h.content.trim().length > 0
  ).slice(-10).map((h) => ({
    role: h.role,
    content: h.content.trim().slice(0, 2200)
  }));
  if (sanitizedHistory.length === 0) {
    return {
      system: systemPrompt,
      turns: [
        {
          role: "user",
          content: `${currentUserMsg}${truncNote}

N\u1ED8I DUNG T\xC0I LI\u1EC6U:
${context}`
        }
      ]
    };
  }
  const turns = [
    {
      role: "user",
      content: `\u0110\xE2y l\xE0 n\u1ED9i dung t\xE0i li\u1EC7u tham chi\u1EBFu cho cu\u1ED9c h\u1ED9i tho\u1EA1i n\xE0y:${truncNote}

${context}`
    },
    {
      role: "assistant",
      content: "T\xF4i \u0111\xE3 \u0111\u1ECDc xong t\xE0i li\u1EC7u. B\u1EA1n c\u1EA7n h\u1ECFi hay ph\xE2n t\xEDch n\u1ED9i dung n\xE0o?"
    },
    ...sanitizedHistory,
    {
      role: "user",
      content: currentUserMsg
    }
  ];
  return { system: systemPrompt, turns };
}
function parseAutoFrameResponse(rawText, validBlockIds) {
  const cleaned = stripThinkingTags(rawText);
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  const jsonStart = candidate.indexOf("{");
  const jsonEnd = candidate.lastIndexOf("}");
  if (jsonStart >= 0 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(candidate.slice(jsonStart, jsonEnd + 1));
      const summary = typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim() : "\u0110\xE3 t\u1EF1 \u0111\u1ED9ng ch\u1ECDn v\xE0 \u0111\xF3ng khung c\xE1c \u0111o\u1EA1n tr\u1ECDng t\xE2m trong t\xE0i li\u1EC7u.";
      const suggestedFrames = [];
      if (Array.isArray(parsed.highlights)) {
        for (const item of parsed.highlights) {
          if (item && typeof item === "object") {
            const obj = item;
            const rawId = typeof obj.blockId === "string" ? obj.blockId.replace(/^\[|\]$/g, "").trim() : "";
            if (rawId && validBlockIds.has(rawId)) {
              suggestedFrames.push({
                blockId: rawId,
                reason: typeof obj.reason === "string" ? obj.reason.trim() : "\u0110i\u1EC3m ch\xEDnh do AI ch\u1ECDn"
              });
            }
          }
        }
      }
      return { answer: summary, suggestedFrames };
    } catch {
    }
  }
  return { answer: cleaned, suggestedFrames: [] };
}
function extractGroundingSources(groundingMetadata) {
  const seen = /* @__PURE__ */ new Set();
  const sources = [];
  for (const chunk of groundingMetadata?.groundingChunks ?? []) {
    const uri = (chunk.web?.uri ?? "").trim();
    if (!uri || seen.has(uri)) continue;
    if (!/^https?:\/\//i.test(uri)) continue;
    seen.add(uri);
    let title = (chunk.web?.title ?? "").trim();
    if (!title) {
      try {
        title = new URL(uri).hostname;
      } catch {
        title = uri;
      }
    }
    sources.push({ title, uri });
  }
  const searchQueries = (groundingMetadata?.webSearchQueries ?? []).map((q) => q.trim()).filter(Boolean);
  return { sources, searchQueries };
}
function toGeminiContents(turns) {
  return turns.map((t) => ({
    role: t.role === "assistant" ? "model" : "user",
    parts: [{ text: t.content }]
  }));
}
function toOpenAIMessages(system, turns) {
  return [
    { role: "system", content: system },
    ...turns.map((t) => ({ role: t.role, content: t.content }))
  ];
}
async function callGemini(model, apiKey, system, turns, useGoogleSearch) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents: toGeminiContents(turns),
    generationConfig: { temperature: useGoogleSearch ? 0.25 : 0.15 }
  };
  if (useGoogleSearch) {
    payload.tools = [{ google_search: {} }];
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        `Gemini API (${model}) t\u1EEB ch\u1ED1i y\xEAu c\u1EA7u (${data.error?.message ?? res.status}). Ki\u1EC3m tra l\u1EA1i GEMINI_API_KEY.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        "Gemini \u0111ang t\u1EA1m ch\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi (rate limit). H\xE3y th\u1EED \u0111\u1EE3i \xEDt gi\xE2y ho\u1EB7c \u0111\u1ED5i model kh\xE1c."
      );
    }
    throw new Error(
      `L\u1ED7i g\u1ECDi Gemini (${res.status}): ${data.error?.message ?? "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
    );
  }
  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
  if (!text) {
    throw new Error("Gemini kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung ph\xE2n t\xEDch.");
  }
  const { sources, searchQueries } = useGoogleSearch ? extractGroundingSources(candidate?.groundingMetadata) : { sources: [], searchQueries: [] };
  return { text, modelUsed: model, sources, searchQueries };
}
async function streamGemini(model, apiKey, system, turns, useGoogleSearch, onDelta) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents: toGeminiContents(turns),
    generationConfig: { temperature: useGoogleSearch ? 0.25 : 0.15 }
  };
  if (useGoogleSearch) {
    payload.tools = [{ google_search: {} }];
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok || !res.body) {
    const errData = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(
        "Gemini \u0111ang t\u1EA1m ch\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi (rate limit). H\xE3y th\u1EED \u0111\u1EE3i \xEDt gi\xE2y r\u1ED3i th\u1EED l\u1EA1i."
      );
    }
    throw new Error(
      `L\u1ED7i g\u1ECDi Gemini (${res.status}): ${errData.error?.message ?? "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
    );
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let fullText = "";
  const allSources = /* @__PURE__ */ new Map();
  const allQueries = /* @__PURE__ */ new Set();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(jsonStr);
        const candidate = parsed.candidates?.[0];
        const delta = candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        if (delta) {
          fullText += delta;
          onDelta(delta);
        }
        if (useGoogleSearch && candidate?.groundingMetadata) {
          const { sources, searchQueries } = extractGroundingSources(
            candidate.groundingMetadata
          );
          for (const s of sources) allSources.set(s.uri, s);
          for (const q of searchQueries) allQueries.add(q);
        }
      } catch {
      }
    }
  }
  if (!fullText.trim()) {
    throw new Error("Gemini kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung ph\xE2n t\xEDch.");
  }
  return {
    text: fullText.trim(),
    modelUsed: model,
    sources: Array.from(allSources.values()),
    searchQueries: Array.from(allQueries.values())
  };
}
var ThinkTagStreamFilter = class {
  insideThink = false;
  carry = "";
  push(chunk) {
    const input = this.carry + chunk;
    this.carry = "";
    let out = "";
    let idx = 0;
    while (idx < input.length) {
      if (!this.insideThink) {
        const openIdx = input.indexOf("<think>", idx);
        if (openIdx === -1) {
          const partial = input.lastIndexOf("<");
          if (partial >= idx && "<think>".startsWith(input.slice(partial))) {
            out += input.slice(idx, partial);
            this.carry = input.slice(partial);
          } else {
            out += input.slice(idx);
          }
          break;
        }
        out += input.slice(idx, openIdx);
        this.insideThink = true;
        idx = openIdx + 7;
      } else {
        const closeIdx = input.indexOf("</think>", idx);
        if (closeIdx === -1) {
          const partial = input.lastIndexOf("<");
          if (partial >= idx && "</think>".startsWith(input.slice(partial))) {
            this.carry = input.slice(partial);
          }
          break;
        }
        this.insideThink = false;
        idx = closeIdx + 8;
      }
    }
    return out;
  }
  flush() {
    if (this.insideThink) return "";
    const rem = this.carry;
    this.carry = "";
    return rem;
  }
};
async function callOpenAICompatible(opts) {
  const res = await fetch(opts.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${opts.apiKey}`,
      ...opts.extraHeaders ?? {}
    },
    body: JSON.stringify({
      model: opts.model,
      messages: toOpenAIMessages(opts.system, opts.turns),
      temperature: 0.2
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `${opts.providerLabel} t\u1EEB ch\u1ED1i API key (${data.error?.message ?? res.status}). Ki\u1EC3m tra l\u1EA1i ${opts.envVarName}.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        `${opts.providerLabel} \u0111ang t\u1EA1m ch\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi mi\u1EC5n ph\xED. H\xE3y th\u1EED l\u1EA1i sau ho\u1EB7c \u0111\u1ED5i model kh\xE1c.`
      );
    }
    throw new Error(
      `L\u1ED7i ${opts.providerLabel} (${res.status}): ${data.error?.message ?? "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
    );
  }
  const text = stripThinkingTags(data.choices?.[0]?.message?.content ?? "");
  if (!text) {
    throw new Error(`${opts.providerLabel} kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung.`);
  }
  return {
    text,
    modelUsed: data.model || opts.model,
    sources: [],
    searchQueries: []
  };
}
async function streamOpenAICompatible(opts) {
  const res = await fetch(opts.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${opts.apiKey}`,
      ...opts.extraHeaders ?? {}
    },
    body: JSON.stringify({
      model: opts.model,
      stream: true,
      messages: toOpenAIMessages(opts.system, opts.turns),
      temperature: 0.2
    })
  });
  if (!res.ok || !res.body) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(
      `L\u1ED7i ${opts.providerLabel} (${res.status}): ${errData.error?.message ?? "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
    );
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  const filter = new ThinkTagStreamFilter();
  let buffer = "";
  let fullText = "";
  let modelUsed = opts.model;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(jsonStr);
        if (parsed.model) modelUsed = parsed.model;
        const rawDelta = parsed.choices?.[0]?.delta?.content ?? "";
        if (rawDelta) {
          const cleanDelta = filter.push(rawDelta);
          if (cleanDelta) {
            fullText += cleanDelta;
            opts.onDelta(cleanDelta);
          }
        }
      } catch {
      }
    }
  }
  const tail = filter.flush();
  if (tail) {
    fullText += tail;
    opts.onDelta(tail);
  }
  if (!fullText.trim()) {
    throw new Error(`${opts.providerLabel} kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung.`);
  }
  return { text: fullText.trim(), modelUsed, sources: [], searchQueries: [] };
}
async function callOllamaLocal(system, turns, onDelta) {
  const baseUrl = (process.env.OLLAMA_URL?.trim() || "http://localhost:11434").replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL?.trim() || "qwen3:8b";
  const streaming = Boolean(onDelta);
  let res;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: streaming,
        messages: toOpenAIMessages(system, turns)
      })
    });
  } catch {
    throw new Error(
      `Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c Ollama t\u1EA1i ${baseUrl}. H\xE3y \u0111\u1EA3m b\u1EA3o Ollama \u0111ang ch\u1EA1y tr\xEAn m\xE1y (l\u1EC7nh: ollama run ${model}).`
    );
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      `L\u1ED7i Ollama (${res.status}): ${data.error ?? `H\xE3y ki\u1EC3m tra \u0111\xE3 t\u1EA3i model "${model}" b\u1EB1ng l\u1EC7nh: ollama pull ${model}`}`
    );
  }
  if (!streaming || !res.body) {
    const data = await res.json().catch(() => ({}));
    const text = stripThinkingTags(data.message?.content ?? "");
    if (!text) throw new Error("Ollama kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung.");
    return { text, modelUsed: `ollama/${model}`, sources: [], searchQueries: [] };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  const filter = new ThinkTagStreamFilter();
  let buffer = "";
  let fullText = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      try {
        const parsed = JSON.parse(line);
        const rawDelta = parsed.message?.content ?? "";
        if (rawDelta) {
          const clean = filter.push(rawDelta);
          if (clean) {
            fullText += clean;
            onDelta?.(clean);
          }
        }
      } catch {
      }
    }
  }
  const tail = filter.flush();
  if (tail) {
    fullText += tail;
    onDelta?.(tail);
  }
  if (!fullText.trim()) throw new Error("Ollama kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung.");
  return { text: fullText.trim(), modelUsed: `ollama/${model}`, sources: [], searchQueries: [] };
}
function prepareAnalysis(req) {
  reloadLocalEnv();
  const providerId = normalizeProviderId(req.provider);
  const meta = PROVIDER_DEFS.find((p) => p.id === providerId) ?? PROVIDER_DEFS[0];
  const groundingMode = req.action === "auto-frame" ? "internal-only" : req.groundingMode === "with-web-sources" ? "with-web-sources" : "internal-only";
  const docList = Array.isArray(req.documents) && req.documents.length > 0 ? req.documents : [req.document];
  const { context, validBlockIds, truncated } = buildMultiDocumentContext(
    docList,
    meta.maxChars
  );
  const { system, turns } = buildConversationPayload(
    req,
    groundingMode,
    meta.supportsWebSearch,
    context,
    docList.length,
    truncated
  );
  const useGoogleSearch = groundingMode === "with-web-sources" && meta.supportsWebSearch;
  return { providerId, meta, groundingMode, validBlockIds, system, turns, useGoogleSearch };
}
async function analyzeWithAI(req) {
  const {
    providerId,
    meta,
    groundingMode,
    validBlockIds,
    system,
    turns,
    useGoogleSearch
  } = prepareAnalysis(req);
  let rawResult;
  if (providerId === "gemini-3.8-flash" || providerId === "gemini-4-hydrogen" || providerId === "gemini-3.5-flash-lite") {
    const apiKey = requireKeyOrThrow(providerId);
    rawResult = await callGemini(meta.modelName, apiKey, system, turns, useGoogleSearch);
  } else if (providerId === "ollama-local") {
    rawResult = await callOllamaLocal(system, turns);
  } else {
    const apiKey = requireKeyOrThrow(providerId);
    const isOpenRouter = providerId === "openrouter-free" || providerId === "openrouter-nemotron-ultra";
    rawResult = await callOpenAICompatible({
      endpoint: meta.endpoint,
      apiKey,
      model: meta.modelName,
      envVarName: meta.envVarName,
      providerLabel: meta.label,
      extraHeaders: isOpenRouter ? {
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "DocLens Reader"
      } : void 0,
      system,
      turns
    });
  }
  if (req.action === "auto-frame") {
    const parsed = parseAutoFrameResponse(rawResult.text, validBlockIds);
    return {
      answer: parsed.answer,
      suggestedFrames: parsed.suggestedFrames,
      sources: [],
      searchQueries: [],
      groundingMode,
      modelUsed: rawResult.modelUsed,
      provider: providerId
    };
  }
  return {
    answer: rawResult.text,
    sources: rawResult.sources,
    searchQueries: rawResult.searchQueries,
    groundingMode,
    modelUsed: rawResult.modelUsed,
    provider: providerId
  };
}
async function analyzeWithAIStream(req, onDelta) {
  if (req.action === "auto-frame") {
    const res = await analyzeWithAI(req);
    onDelta(res.answer);
    return res;
  }
  const {
    providerId,
    meta,
    groundingMode,
    system,
    turns,
    useGoogleSearch
  } = prepareAnalysis(req);
  let rawResult;
  if (providerId === "gemini-3.8-flash" || providerId === "gemini-4-hydrogen" || providerId === "gemini-3.5-flash-lite") {
    const apiKey = requireKeyOrThrow(providerId);
    rawResult = await streamGemini(
      meta.modelName,
      apiKey,
      system,
      turns,
      useGoogleSearch,
      onDelta
    );
  } else if (providerId === "ollama-local") {
    rawResult = await callOllamaLocal(system, turns, onDelta);
  } else {
    const apiKey = requireKeyOrThrow(providerId);
    const isOpenRouter = providerId === "openrouter-free" || providerId === "openrouter-nemotron-ultra";
    rawResult = await streamOpenAICompatible({
      endpoint: meta.endpoint,
      apiKey,
      model: meta.modelName,
      envVarName: meta.envVarName,
      providerLabel: meta.label,
      extraHeaders: isOpenRouter ? {
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "DocLens Reader"
      } : void 0,
      system,
      turns,
      onDelta
    });
  }
  return {
    answer: rawResult.text,
    sources: rawResult.sources,
    searchQueries: rawResult.searchQueries,
    groundingMode,
    modelUsed: rawResult.modelUsed,
    provider: providerId
  };
}

// server/ai/visionOcr.ts
var VISION_MODEL = "gemini-3.8-flash";
var MAX_VISION_BYTES = 18 * 1024 * 1024;
function isGeminiVisionAvailable() {
  reloadLocalEnv();
  return Boolean((process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim());
}
async function extractWithGeminiVision(buffer, mimeType, fileName) {
  reloadLocalEnv();
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error(
      "C\u1EA7n c\xF3 GEMINI_API_KEY (trong file .env ho\u1EB7c Environment Variables) \u0111\u1EC3 \u0111\u1ECDc \u1EA3nh ch\u1EE5p / PDF scan b\u1EB1ng AI Vision."
    );
  }
  if (buffer.length > MAX_VISION_BYTES) {
    throw new Error(
      `File "${fileName}" v\u01B0\u1EE3t qu\xE1 18 MB n\xEAn kh\xF4ng th\u1EC3 g\u1EEDi tr\u1EF1c ti\u1EBFp qua AI Vision OCR.`
    );
  }
  const prompt = [
    "B\u1EA1n l\xE0 h\u1EC7 th\u1ED1ng OCR v\xE0 chu\u1EA9n h\xF3a t\xE0i li\u1EC7u ti\u1EBFng Vi\u1EC7t sang Markdown/Word c\xF3 \u0111\u1ED9 ch\xEDnh x\xE1c cao.",
    "H\xE3y tr\xEDch xu\u1EA5t TO\xC0N B\u1ED8 n\u1ED9i dung trong t\xE0i li\u1EC7u/\u1EA3nh \u0111\xEDnh k\xE8m theo \u0111\xFAng th\u1EE9 t\u1EF1 \u0111\u1ECDc, tu\xE2n th\u1EE7 nghi\xEAm ng\u1EB7t:",
    "1. Gi\u1EEF ch\xEDnh x\xE1c tuy\u1EC7t \u0111\u1ED1i d\u1EA5u ti\u1EBFng Vi\u1EC7t, s\u1ED1 th\u1EE9 t\u1EF1, m\xE3 \u0111\u1EC1, ti\xEAu \u0111\u1EC1 l\u1EDBn (#, ##, ###) v\xE0 g\u1EA1ch \u0111\u1EA7u d\xF2ng (- ).",
    "2. M\u1ECDi b\u1EA3ng bi\u1EC3u (nh\u01B0 b\u1EA3ng \u0111\xE1p \xE1n C\xE2u 1..10, b\u1EA3ng s\u1ED1 li\u1EC7u, bi\u1EC3u m\u1EABu) B\u1EAET BU\u1ED8C tr\xECnh b\xE0y b\u1EB1ng b\u1EA3ng Markdown chu\u1EA9n d\xF9ng d\u1EA5u | (v\xED d\u1EE5: | C\xE2u 1 | C\xE2u 2 | ... v\xE0 d\xF2ng ph\xE2n c\xE1ch | --- | --- |).",
    "3. M\u1ECDi c\xF4ng th\u1EE9c To\xE1n, V\u1EADt l\xFD, H\xF3a h\u1ECDc ph\u1EA3i vi\u1EBFt b\u1EB1ng k\xFD t\u1EF1 Unicode d\u1EC5 \u0111\u1ECDc tr\u1EF1c ti\u1EBFp trong Word (v\xED d\u1EE5: H\u2082SO\u2084, Fe\u2082O\u2083, x\xB2 + 2x - 3 = 0, \u2192, \u21CC, \u2265, \u2264, \xB1, \u221A, \u0394, \u03B1, \u03B2, \xB0C), KH\xD4NG vi\u1EBFt c\xFA ph\xE1p LaTeX th\xF4 c\xF3 d\u1EA5u \\ ho\u1EB7c $$.",
    '4. N\u1EBFu t\xE0i li\u1EC7u c\xF3 nhi\u1EC1u trang, ch\xE8n m\u1ED9t d\xF2ng ri\xEAng "Trang 2", "Trang 3"... gi\u1EEFa c\xE1c trang.',
    "5. KH\xD4NG th\xEAm l\u1EDDi ch\xE0o, l\u1EDDi gi\u1EA3i th\xEDch hay nh\u1EADn x\xE9t \u2014 ch\u1EC9 tr\u1EA3 v\u1EC1 n\u1ED9i dung \u0111\xE3 tr\xEDch xu\u1EA5t."
  ].join("\n");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${VISION_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: buffer.toString("base64")
              }
            }
          ]
        }
      ],
      generationConfig: { temperature: 0.1 }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Gemini Vision OCR l\u1ED7i (${res.status}): ${data.error?.message ?? "Kh\xF4ng r\xF5 nguy\xEAn nh\xE2n"}`
    );
  }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
  if (!text) {
    throw new Error("Gemini Vision kh\xF4ng tr\xEDch xu\u1EA5t \u0111\u01B0\u1EE3c v\u0103n b\u1EA3n t\u1EEB file n\xE0y.");
  }
  const fenced = text.match(/^```(?:markdown|md)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : text;
}

// server/parsers/documentParser.ts
var execFileAsync = promisify(execFile);
function stripHtmlTags(html) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").trim();
}
function parseHtmlToBlocks(html) {
  const blocks = [];
  let idx = 0;
  const tokenRegex = /<(h[1-6]|table|li|p|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match = null;
  while ((match = tokenRegex.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];
    if (tag === "table") {
      const rows = [];
      const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let rowMatch = null;
      while ((rowMatch = rowRegex.exec(inner)) !== null) {
        const cells = [];
        const cellRegex = /<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi;
        let cellMatch = null;
        while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
          cells.push(stripHtmlTags(cellMatch[2]).replace(/\s+/g, " ").trim());
        }
        if (cells.some((c) => c.length > 0)) {
          rows.push(cells);
        }
      }
      if (rows.length > 0) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: "table",
          text: rows[0].filter(Boolean).join(" \u2014 "),
          rows
        });
      }
      continue;
    }
    const text = stripHtmlTags(inner).replace(/[ \t]+/g, " ").trim();
    if (!text) continue;
    if (tag.startsWith("h")) {
      const level = Math.min(4, Math.max(1, Number.parseInt(tag.slice(1), 10) || 2));
      blocks.push({
        id: `blk-${++idx}`,
        kind: "heading",
        level,
        text
      });
    } else if (tag === "li") {
      blocks.push({
        id: `blk-${++idx}`,
        kind: "list-item",
        text
      });
    } else if (tag === "pre") {
      blocks.push({
        id: `blk-${++idx}`,
        kind: "code",
        text
      });
    } else {
      const inferredHeading = detectHeadingLevel(text);
      if (inferredHeading) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: "heading",
          level: inferredHeading,
          text
        });
      } else {
        blocks.push({
          id: `blk-${++idx}`,
          kind: "paragraph",
          text
        });
      }
    }
  }
  if (blocks.length === 0) {
    return parsePlainTextToBlocks(stripHtmlTags(html));
  }
  return blocks;
}
function parseMarkdownPipeRow(line) {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return null;
  const pipeCount = (trimmed.match(/\|/g) ?? []).length;
  if (pipeCount < 2) return null;
  let inner = trimmed;
  if (inner.startsWith("|")) inner = inner.slice(1);
  if (inner.endsWith("|")) inner = inner.slice(0, -1);
  const cells = inner.split("|").map((c) => c.trim());
  return cells.length >= 2 ? cells : null;
}
function isMarkdownTableSeparator(cells) {
  return cells.every((c) => /^:?-{2,}:?$/.test(c.trim()) || c.trim() === "");
}
function parsePlainTextToBlocks(rawText) {
  const blocks = [];
  let idx = 0;
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  let tableAccumulator = [];
  const flushTable = () => {
    if (tableAccumulator.length >= 2) {
      const maxCols = Math.max(...tableAccumulator.map((r) => r.length));
      if (maxCols >= 2) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: "table",
          text: tableAccumulator[0].filter(Boolean).join(" \u2014 "),
          rows: tableAccumulator
        });
        tableAccumulator = [];
        return;
      }
    }
    for (const row of tableAccumulator) {
      const joined = row.filter(Boolean).join("   ");
      if (joined) {
        blocks.push({
          id: `blk-${++idx}`,
          kind: "paragraph",
          text: joined
        });
      }
    }
    tableAccumulator = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const cleanedLine = rawLine.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").trim();
    if (!cleanedLine) {
      if (tableAccumulator.length > 0) {
        const nextLine = lines[i + 1];
        if (nextLine && nextLine.includes("	")) {
          const nextCells = nextLine.split("	").map((c) => c.replace(/[\x00-\x1F]/g, " ").trim());
          if (nextCells.filter(Boolean).length >= 2) {
            continue;
          }
        }
        if (nextLine && parseMarkdownPipeRow(nextLine)) {
          continue;
        }
        flushTable();
      }
      continue;
    }
    const pageBreakMarker = cleanedLine.match(/^\[\[PAGE_BREAK:(\d+)\]\]$/);
    if (pageBreakMarker) {
      if (tableAccumulator.length > 0) flushTable();
      blocks.push({
        id: `blk-${++idx}`,
        kind: "page-break",
        text: `Trang ${pageBreakMarker[1]}`
      });
      continue;
    }
    const standalonePageLabel = cleanedLine.match(/^Trang\s+(\d+)$/i);
    if (standalonePageLabel) {
      if (tableAccumulator.length > 0) flushTable();
      if (blocks.length === 0 && standalonePageLabel[1] === "1") {
        continue;
      }
      blocks.push({
        id: `blk-${++idx}`,
        kind: "page-break",
        text: `Trang ${standalonePageLabel[1]}`
      });
      continue;
    }
    const pipeCells = parseMarkdownPipeRow(cleanedLine);
    if (pipeCells) {
      if (isMarkdownTableSeparator(pipeCells)) {
        continue;
      }
      if (pipeCells.filter(Boolean).length >= 2) {
        tableAccumulator.push(pipeCells);
        continue;
      }
    }
    if (rawLine.includes("	")) {
      const cells = rawLine.split("	").map((c) => c.replace(/[\x00-\x1F]/g, " ").trim());
      if (cells.filter(Boolean).length >= 2) {
        tableAccumulator.push(cells);
        continue;
      }
    }
    if (tableAccumulator.length > 0) {
      flushTable();
    }
    const mdHeading = cleanedLine.match(/^(#{1,4})\s+(.+)$/);
    if (mdHeading) {
      blocks.push({
        id: `blk-${++idx}`,
        kind: "heading",
        level: mdHeading[1].length,
        text: mdHeading[2].trim()
      });
      continue;
    }
    const bulletMatch = cleanedLine.match(/^([-•*+]|\([a-z0-9]+\)|[a-z]\))\s+(.+)$/i);
    if (bulletMatch) {
      blocks.push({
        id: `blk-${++idx}`,
        kind: "list-item",
        text: bulletMatch[2].trim()
      });
      continue;
    }
    const headingLevel = detectHeadingLevel(cleanedLine);
    if (headingLevel) {
      blocks.push({
        id: `blk-${++idx}`,
        kind: "heading",
        level: headingLevel,
        text: cleanedLine
      });
    } else {
      blocks.push({
        id: `blk-${++idx}`,
        kind: "paragraph",
        text: cleanedLine
      });
    }
  }
  if (tableAccumulator.length > 0) {
    flushTable();
  }
  return blocks;
}
async function parseDocxBuffer(buffer) {
  const result = await mammoth.convertToHtml({ buffer });
  if (result.value && result.value.trim()) {
    return parseHtmlToBlocks(result.value);
  }
  const rawResult = await mammoth.extractRawText({ buffer });
  return parsePlainTextToBlocks(rawResult.value || "");
}
async function parseLegacyDocFile(filePath) {
  const extractor = new WordExtractor();
  const extracted = await extractor.extract(filePath);
  const parts = [
    extracted.getHeaders({ includeFooters: false }),
    extracted.getBody(),
    extracted.getFootnotes(),
    extracted.getEndnotes()
  ].filter((s) => typeof s === "string" && s.trim().length > 0).join("\n\n");
  return parsePlainTextToBlocks(parts);
}
function parseCsvToMatrix(csvText) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}
function decodeXmlEntities(raw) {
  return raw.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(
    /&#x([0-9a-fA-F]+);/g,
    (_m, hex) => String.fromCodePoint(Number.parseInt(hex, 16))
  ).replace(
    /&#(\d+);/g,
    (_m, dec) => String.fromCodePoint(Number.parseInt(dec, 10))
  );
}
function colRefToIndex(cellRef) {
  const letters = cellRef.match(/^[A-Za-z]+/)?.[0]?.toUpperCase() ?? "";
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, index - 1);
}
function extractXmlTextNodes(xmlFragment) {
  const parts = [];
  const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let m = null;
  while ((m = tRegex.exec(xmlFragment)) !== null) {
    parts.push(decodeXmlEntities(m[1]));
  }
  return parts.join("").replace(/\s+/g, " ").trim();
}
function getXmlAttr(attrs, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = attrs.match(new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*"([^"]*)"`));
  return match ? decodeXmlEntities(match[1]) : void 0;
}
function parseSharedStringsXml(xml) {
  const strings = [];
  const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let m = null;
  while ((m = siRegex.exec(xml)) !== null) {
    strings.push(extractXmlTextNodes(m[1]));
  }
  return strings;
}
function parseWorkbookSheetsXml(workbookXml, relsXml) {
  const targetByRelId = /* @__PURE__ */ new Map();
  const relRegex = /<Relationship\b([^>]*?)\/?>/g;
  let rm = null;
  while ((rm = relRegex.exec(relsXml)) !== null) {
    const id = getXmlAttr(rm[1], "Id");
    const target = getXmlAttr(rm[1], "Target");
    if (id && target) {
      const cleaned = target.replace(/^\/+/, "");
      const normalized = cleaned.startsWith("xl/") ? cleaned : `xl/${cleaned}`;
      targetByRelId.set(id, normalized);
    }
  }
  const sheets = [];
  const sheetRegex = /<sheet\b([^>]*?)\/?>/g;
  let sm = null;
  let fallbackIdx = 1;
  while ((sm = sheetRegex.exec(workbookXml)) !== null) {
    const name = getXmlAttr(sm[1], "name") ?? `Sheet ${fallbackIdx}`;
    const relId = getXmlAttr(sm[1], "r:id");
    const resolvedPath = (relId ? targetByRelId.get(relId) : void 0) ?? `xl/worksheets/sheet${fallbackIdx}.xml`;
    sheets.push({ name, path: resolvedPath });
    fallbackIdx += 1;
  }
  return sheets;
}
function parseWorksheetXml(xml, sharedStrings) {
  const matrix = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm = null;
  while ((rm = rowRegex.exec(xml)) !== null) {
    const rowBody = rm[1];
    const cells = [];
    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm = null;
    let seqCol = 0;
    while ((cm = cellRegex.exec(rowBody)) !== null) {
      const attrs = cm[1] ?? "";
      const body = cm[2] ?? "";
      const ref = getXmlAttr(attrs, "r");
      const colIdx = ref ? colRefToIndex(ref) : seqCol;
      seqCol = colIdx + 1;
      const cellType = getXmlAttr(attrs, "t") ?? "";
      let value = "";
      if (cellType === "inlineStr") {
        const isMatch = body.match(/<is(?:\s[^>]*)?>([\s\S]*?)<\/is>/);
        value = isMatch ? extractXmlTextNodes(isMatch[1]) : "";
      } else {
        const vMatch = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
        const rawVal = vMatch ? decodeXmlEntities(vMatch[1]).trim() : "";
        if (cellType === "s") {
          const sIdx = Number.parseInt(rawVal, 10);
          value = Number.isFinite(sIdx) ? sharedStrings[sIdx] ?? "" : "";
        } else if (cellType === "b") {
          value = rawVal === "1" ? "TRUE" : rawVal === "0" ? "FALSE" : "";
        } else if (!cellType || cellType === "n") {
          const num = Number(rawVal);
          if (rawVal !== "" && Number.isFinite(num)) {
            value = Number.isInteger(num) ? num.toLocaleString("vi-VN") : num.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
          } else {
            value = rawVal;
          }
        } else {
          value = rawVal.replace(/\s+/g, " ").trim();
        }
      }
      while (cells.length < colIdx) {
        cells.push("");
      }
      cells[colIdx] = value;
    }
    if (cells.some((c) => c.length > 0)) {
      matrix.push(cells);
    }
  }
  return matrix;
}
function appendSheetMatrixBlocks(blocks, sheetName, matrix, nextId) {
  if (matrix.length === 0) return;
  blocks.push({
    id: nextId(),
    kind: "sheet-header",
    level: 1,
    sheetName,
    text: `B\u1EA3ng t\xEDnh: ${sheetName}`
  });
  let tableRows = [];
  const flushSheetTable = () => {
    if (tableRows.length === 0) return;
    let maxColIndex = 0;
    for (const r of tableRows) {
      for (let c = r.length - 1; c >= 0; c--) {
        if (r[c] !== "") {
          if (c > maxColIndex) maxColIndex = c;
          break;
        }
      }
    }
    const trimmedRows = tableRows.map((r) => r.slice(0, Math.min(maxColIndex + 1, 16)));
    blocks.push({
      id: nextId(),
      kind: "table",
      sheetName,
      text: trimmedRows[0].filter(Boolean).join(" \u2014 "),
      rows: trimmedRows
    });
    tableRows = [];
  };
  for (const cells of matrix) {
    const nonEmpty = cells.filter((c) => c.length > 0);
    if (nonEmpty.length === 0) {
      flushSheetTable();
      continue;
    }
    if (nonEmpty.length === 1 && nonEmpty[0].length > 25 && tableRows.length === 0) {
      const lineText = nonEmpty[0];
      const headingLvl = detectHeadingLevel(lineText);
      blocks.push({
        id: nextId(),
        kind: headingLvl ? "heading" : "paragraph",
        level: headingLvl,
        sheetName,
        text: lineText
      });
    } else {
      tableRows.push(cells);
    }
  }
  flushSheetTable();
}
async function parseSpreadsheetBuffer(buffer, ext) {
  if (ext === ".xls") {
    throw new Error(
      "\u0110\u1ECBnh d\u1EA1ng .xls c\u0169 \u0111\xE3 t\u1EA1m ng\u01B0ng h\u1ED7 tr\u1EE3 v\xEC l\xFD do b\u1EA3o m\u1EADt. Vui l\xF2ng m\u1EDF trong Excel/Google Sheets v\xE0 l\u01B0u l\u1EA1i th\xE0nh .xlsx."
    );
  }
  const blocks = [];
  let idx = 0;
  const nextId = () => `blk-${++idx}`;
  if (ext === ".csv") {
    const matrix = parseCsvToMatrix(buffer.toString("utf-8"));
    appendSheetMatrixBlocks(blocks, "CSV", matrix, nextId);
    return { blocks, sheetNames: matrix.length > 0 ? ["CSV"] : [] };
  }
  const zip = await JSZip.loadAsync(buffer);
  const sharedStringsXml = await zip.file("xl/sharedStrings.xml")?.async("string") ?? "";
  const sharedStrings = sharedStringsXml ? parseSharedStringsXml(sharedStringsXml) : [];
  const workbookXml = await zip.file("xl/workbook.xml")?.async("string") ?? "";
  const relsXml = await zip.file("xl/_rels/workbook.xml.rels")?.async("string") ?? "";
  const sheetRefs = parseWorkbookSheetsXml(workbookXml, relsXml);
  const sheetNames = [];
  for (const sheetRef of sheetRefs) {
    const sheetXml = await zip.file(sheetRef.path)?.async("string");
    if (!sheetXml) continue;
    const matrix = parseWorksheetXml(sheetXml, sharedStrings);
    if (matrix.length > 0) {
      sheetNames.push(sheetRef.name);
      appendSheetMatrixBlocks(blocks, sheetRef.name, matrix, nextId);
    }
  }
  return { blocks, sheetNames };
}
function renderPdfPageWithLayout(pageData, pageNum) {
  return pageData.getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false }).then((textContent) => {
    const positioned = (textContent.items ?? []).filter((it) => typeof it.str === "string" && it.str.length > 0 && Array.isArray(it.transform)).map((it) => {
      const x = Number(it.transform[4]) || 0;
      const y = Number(it.transform[5]) || 0;
      const fontSize = Math.abs(Number(it.transform[3])) || Math.abs(Number(it.transform[0])) || Math.abs(Number(it.height)) || 10;
      const width = typeof it.width === "number" && it.width > 0 ? it.width : it.str.length * fontSize * 0.48;
      return { str: it.str, x, y, width, fontSize };
    }).filter((it) => it.str.trim().length > 0);
    if (positioned.length === 0) return "";
    positioned.sort((a, b) => b.y - a.y || a.x - b.x);
    const visualLines = [];
    for (const item of positioned) {
      const current = visualLines.find(
        (line) => Math.abs(item.y - line.y) <= Math.max(2.5, Math.max(line.fontSize, item.fontSize) * 0.38)
      );
      if (current) {
        current.items.push(item);
      } else {
        visualLines.push({
          y: item.y,
          fontSize: item.fontSize,
          items: [item]
        });
      }
    }
    visualLines.sort((a, b) => b.y - a.y);
    const renderedLines = [];
    if (pageNum > 1) {
      renderedLines.push(`[[PAGE_BREAK:${pageNum}]]`);
    }
    for (const line of visualLines) {
      line.items.sort((a, b) => a.x - b.x);
      let text = "";
      for (let i = 0; i < line.items.length; i++) {
        const curr = line.items[i];
        if (i === 0) {
          text = curr.str.trimStart();
          continue;
        }
        const prev = line.items[i - 1];
        const gap = curr.x - (prev.x + prev.width);
        const avgFont = (prev.fontSize + curr.fontSize) / 2;
        if (gap > Math.max(8, avgFont * 0.85)) {
          text = `${text.trimEnd()}	${curr.str.trimStart()}`;
        } else if (gap > Math.max(1.5, avgFont * 0.16)) {
          if (!text.endsWith(" ") && !curr.str.startsWith(" ")) {
            text += " ";
          }
          text += curr.str;
        } else {
          text += curr.str;
        }
      }
      const finalLine = text.replace(/^[ ]+|[ ]+$/g, "");
      if (finalLine) {
        renderedLines.push(finalLine);
      }
    }
    return renderedLines.join("\n");
  });
}
async function parsePdfFile(filePath, buffer) {
  try {
    const pyScript = [
      "import sys, json",
      "try:\n import pymupdf as fitz\nexcept ImportError:\n import fitz",
      "doc = fitz.open(sys.argv[1])",
      'pages = [page.get_text("text") for page in doc]',
      'sys.stdout.buffer.write(json.dumps({"text": "\\n\\n".join(pages)}, ensure_ascii=False).encode("utf-8"))'
    ].join("; ");
    const { stdout } = await execFileAsync("python", ["-c", pyScript, filePath], {
      maxBuffer: 25 * 1024 * 1024
    });
    const parsed = JSON.parse(stdout);
    if (parsed.text && parsed.text.trim()) {
      return parsePlainTextToBlocks(parsed.text);
    }
  } catch {
  }
  const pdfParseModule = await import("pdf-parse");
  const pdfParse = pdfParseModule.default;
  let pageCounter = 0;
  const data = await pdfParse(buffer, {
    pagerender: (pageData) => {
      pageCounter += 1;
      return renderPdfPageWithLayout(pageData, pageCounter);
    }
  });
  return parsePlainTextToBlocks(data.text || "");
}
function parseRtfText(rawRtf) {
  const stripped = rawRtf.replace(/\\par[d]?/g, "\n").replace(/\\tab/g, "	").replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16))).replace(/\\[a-z]+-?\d*\s?/gi, "").replace(/[{}]/g, "");
  return parsePlainTextToBlocks(stripped);
}
var IMAGE_MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};
async function parseDocumentFromPath(filePath, originalName, options) {
  const stat = await fs.stat(filePath);
  const fileName = originalName ?? path2.basename(filePath);
  const lowerName = fileName.toLowerCase();
  let ext = path2.extname(lowerName);
  if (!ext && lowerName.includes(".")) {
    ext = `.${lowerName.split(".").pop()}`;
  }
  const buffer = await fs.readFile(filePath);
  let rawBlocks = [];
  let sheetNames;
  let ocrUsed = false;
  if (ext in IMAGE_MIME_BY_EXT) {
    const markdown = await extractWithGeminiVision(
      buffer,
      IMAGE_MIME_BY_EXT[ext],
      fileName
    );
    rawBlocks = parsePlainTextToBlocks(markdown);
    ocrUsed = true;
  } else if (ext === ".docx") {
    rawBlocks = await parseDocxBuffer(buffer);
  } else if (ext === ".doc") {
    const magicHex = buffer.subarray(0, 4).toString("hex");
    const magicAscii = buffer.subarray(0, 5).toString("ascii");
    if (magicHex === "504b0304") {
      rawBlocks = await parseDocxBuffer(buffer);
    } else if (magicAscii === "{\\rtf") {
      rawBlocks = parseRtfText(buffer.toString("latin1"));
    } else {
      rawBlocks = await parseLegacyDocFile(filePath);
    }
  } else if (ext === ".xls" || ext === ".xlsx" || ext === ".csv") {
    const res = await parseSpreadsheetBuffer(buffer, ext);
    rawBlocks = res.blocks;
    sheetNames = res.sheetNames;
  } else if (ext === ".pdf") {
    if (options?.forceVisionOcr) {
      const markdown = await extractWithGeminiVision(
        buffer,
        "application/pdf",
        fileName
      );
      rawBlocks = parsePlainTextToBlocks(markdown);
      ocrUsed = true;
    } else {
      rawBlocks = await parsePdfFile(filePath, buffer);
      const extractedWords = rawBlocks.reduce(
        (sum, b) => sum + (b.text ? b.text.trim().split(/\s+/).filter(Boolean).length : 0),
        0
      );
      if (extractedWords < 25 && buffer.length <= 18 * 1024 * 1024 && isGeminiVisionAvailable()) {
        try {
          const markdown = await extractWithGeminiVision(
            buffer,
            "application/pdf",
            fileName
          );
          const ocrBlocks = parsePlainTextToBlocks(markdown);
          if (ocrBlocks.length > 0) {
            rawBlocks = ocrBlocks;
            ocrUsed = true;
          }
        } catch {
        }
      }
    }
  } else if (ext === ".html" || ext === ".htm") {
    rawBlocks = parseHtmlToBlocks(buffer.toString("utf-8"));
  } else if (ext === ".rtf") {
    rawBlocks = parseRtfText(buffer.toString("utf-8"));
  } else if (ext === ".json") {
    try {
      const pretty = JSON.stringify(JSON.parse(buffer.toString("utf-8")), null, 2);
      rawBlocks = [{ id: "blk-1", kind: "code", text: pretty }];
    } catch {
      rawBlocks = parsePlainTextToBlocks(buffer.toString("utf-8"));
    }
  } else {
    rawBlocks = parsePlainTextToBlocks(buffer.toString("utf-8"));
  }
  const enriched = analyzeAndEnrichBlocks(rawBlocks);
  const estimatedReadMinutes = Math.max(1, Math.ceil(enriched.wordCount / 210));
  const idHash = crypto.createHash("sha1").update(`${fileName}:${stat.size}:${filePath}`).digest("hex").slice(0, 12);
  return {
    id: `doc-${idHash}`,
    fileName,
    filePath,
    extension: ext || ".txt",
    fileSize: stat.size,
    importedAt: (/* @__PURE__ */ new Date()).toISOString(),
    wordCount: enriched.wordCount,
    estimatedReadMinutes,
    ocrUsed: ocrUsed || void 0,
    sheetNames,
    blocks: enriched.blocks,
    outline: enriched.outline,
    autoTakeaways: enriched.autoTakeaways,
    glossaryHits: enriched.glossaryHits,
    summaryStats: enriched.summaryStats
  };
}

// server/exporters/docxExporter.ts
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from "docx";
var FRAME_FILL_HEX = {
  yellow: { bg: "FFFBEB", border: "E5A924" },
  green: { bg: "F0FDF6", border: "22A861" },
  blue: { bg: "F0F7FF", border: "3B82F6" },
  pink: { bg: "FFF1F6", border: "D14D79" }
};
var INLINE_FILL_HEX = {
  yellow: "FEF08A",
  green: "BBF7D0",
  blue: "BFDBFE",
  pink: "FBCFE8"
};
var DEFAULT_FONT = "Calibri";
var INK_PRIMARY = "261820";
var INK_MUTED = "7A5A67";
var ROSE_ACCENT = "C85A7C";
var ROSE_TINT = "FAF0F3";
var BORDER_ROSE = "E6CBD4";
function stripExtension(fileName) {
  const idx = fileName.lastIndexOf(".");
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function isRepeatingTableHeaderRow(row, rowIdx, allRows) {
  if (rowIdx === 0) return true;
  const nonEmpty = row.map((c) => (c ?? "").trim()).filter(Boolean);
  if (nonEmpty.length < 3) return false;
  const numberedHeaderHits = nonEmpty.filter(
    (c) => /^(Câu|Bài|STT|Phần|Mục|Ý|Đề)\s*\d*\.?$/i.test(c)
  ).length;
  if (numberedHeaderHits / nonEmpty.length >= 0.6) {
    return true;
  }
  const firstRow = (allRows[0] ?? []).map((c) => (c ?? "").trim()).filter(Boolean);
  const firstPrefix = firstRow[0]?.match(/^([A-Za-zÀ-ỹĐđ]+)\s+\d+/)?.[1]?.toLowerCase();
  if (firstPrefix) {
    const prefixHits = nonEmpty.filter(
      (c) => c.toLowerCase().startsWith(`${firstPrefix} `)
    ).length;
    if (prefixHits / nonEmpty.length >= 0.6) {
      return true;
    }
  }
  return false;
}
function buildStyledTextRuns(text, blockInlines, baseOpts) {
  const font = baseOpts.font ?? DEFAULT_FONT;
  const size = baseOpts.size ?? 22;
  const color = baseOpts.color ?? INK_PRIMARY;
  const validMarks = blockInlines.filter((m) => m.text.trim().length > 0).sort((a, b) => b.text.trim().length - a.text.trim().length);
  if (validMarks.length === 0 || !text) {
    return [
      new TextRun({
        text,
        font,
        size,
        bold: baseOpts.bold,
        italics: baseOpts.italics,
        color
      })
    ];
  }
  const pattern = validMarks.map((m) => escapeRegExp(m.text.trim())).join("|");
  const regex = new RegExp(`(${pattern})`, "gi");
  const parts = text.split(regex);
  const runs = [];
  for (const part of parts) {
    if (!part) continue;
    const lower = part.toLowerCase();
    const hit = validMarks.find((m) => m.text.trim().toLowerCase() === lower);
    if (!hit) {
      runs.push(
        new TextRun({
          text: part,
          font,
          size,
          bold: baseOpts.bold,
          italics: baseOpts.italics,
          color
        })
      );
      continue;
    }
    const isBold = baseOpts.bold || hit.style === "bold" || hit.style === "bold-highlight";
    const hasHighlight = hit.style === "highlight" || hit.style === "bold-highlight";
    const fillHex = INLINE_FILL_HEX[hit.color] ?? INLINE_FILL_HEX.yellow;
    runs.push(
      new TextRun({
        text: part,
        font,
        size,
        bold: isBold,
        italics: baseOpts.italics,
        color,
        shading: hasHighlight ? { type: ShadingType.CLEAR, color: "auto", fill: fillHex } : void 0
      })
    );
  }
  return runs;
}
function buildTableElement(block, blockInlines) {
  const rows = block.rows ?? [];
  const colCount = Math.max(1, ...rows.map((r) => r.length));
  const maxCellLen = rows.reduce(
    (max, row) => Math.max(max, ...row.map((c) => (c ?? "").trim().length)),
    0
  );
  const isCompactGrid = colCount >= 4 && maxCellLen <= 16;
  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE }
  };
  const colWidthPct = Math.floor(100 / colCount);
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((row, rIdx) => {
      const padded = Array.from({ length: colCount }, (_, cIdx) => row[cIdx] ?? "");
      const isHeader = isRepeatingTableHeaderRow(padded, rIdx, rows);
      return new TableRow({
        tableHeader: rIdx === 0,
        children: padded.map(
          (cellText) => new TableCell({
            width: { size: colWidthPct, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            shading: isHeader ? { type: ShadingType.CLEAR, color: "auto", fill: ROSE_TINT } : void 0,
            margins: {
              top: 100,
              bottom: 100,
              left: 110,
              right: 110
            },
            children: [
              new Paragraph({
                alignment: isCompactGrid ? AlignmentType.CENTER : AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: 276 },
                children: buildStyledTextRuns(cellText, blockInlines, {
                  size: isCompactGrid ? 20 : 21,
                  bold: isHeader || isCompactGrid && !isHeader,
                  color: isCompactGrid && !isHeader ? ROSE_ACCENT : INK_PRIMARY
                })
              })
            ]
          })
        )
      });
    })
  });
}
function buildDocumentChildren(doc, frameMarks, inlineMarks) {
  const frameByBlock = /* @__PURE__ */ new Map();
  for (const fm of frameMarks) {
    if (fm.blockId && (!fm.docId || fm.docId === doc.id) && !frameByBlock.has(fm.blockId)) {
      frameByBlock.set(fm.blockId, fm);
    }
  }
  const inlinesByBlock = /* @__PURE__ */ new Map();
  for (const im of inlineMarks) {
    if (im.blockId && (!im.docId || im.docId === doc.id)) {
      const list = inlinesByBlock.get(im.blockId) ?? [];
      list.push(im);
      inlinesByBlock.set(im.blockId, list);
    }
  }
  const displayTitle = stripExtension(doc.fileName);
  const metaParts = [];
  if (doc.extension) {
    metaParts.push(`Ngu\u1ED3n: ${doc.extension.replace(".", "").toUpperCase()}`);
  }
  if (typeof doc.wordCount === "number" && doc.wordCount > 0) {
    metaParts.push(`${doc.wordCount.toLocaleString("vi-VN")} t\u1EEB`);
  }
  metaParts.push("Chu\u1EA9n h\xF3a sang Word (.docx) b\u1EDFi DocLens");
  const children = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 0, after: 80 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: ROSE_ACCENT, space: 6 }
      },
      children: [
        new TextRun({
          text: displayTitle,
          font: DEFAULT_FONT,
          size: 36,
          bold: true,
          color: INK_PRIMARY
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 40, after: 280 },
      children: [
        new TextRun({
          text: metaParts.join("  \u2022  "),
          font: DEFAULT_FONT,
          size: 18,
          italics: true,
          color: INK_MUTED
        })
      ]
    })
  ];
  for (const blk of doc.blocks) {
    const frame = frameByBlock.get(blk.id);
    const frameStyle = frame ? FRAME_FILL_HEX[frame.color] ?? FRAME_FILL_HEX.yellow : void 0;
    const blockInlines = inlinesByBlock.get(blk.id) ?? [];
    if (blk.kind === "page-break") {
      children.push(
        new Paragraph({
          children: [new PageBreak()]
        })
      );
      continue;
    }
    if (blk.kind === "sheet-header") {
      children.push(
        new Paragraph({
          spacing: { before: 320, after: 120 },
          shading: { type: ShadingType.CLEAR, color: "auto", fill: ROSE_TINT },
          border: {
            left: { style: BorderStyle.SINGLE, size: 18, color: ROSE_ACCENT, space: 8 }
          },
          children: [
            new TextRun({
              text: blk.text,
              font: DEFAULT_FONT,
              size: 26,
              bold: true,
              color: INK_PRIMARY
            })
          ]
        })
      );
      continue;
    }
    if (blk.kind === "heading") {
      const level = blk.level ?? 2;
      const headingLevel = level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
      const fontSize = level === 1 ? 28 : level === 2 ? 25 : 23;
      children.push(
        new Paragraph({
          heading: headingLevel,
          spacing: { before: level === 1 ? 280 : 200, after: 100 },
          children: buildStyledTextRuns(blk.text, blockInlines, {
            size: fontSize,
            bold: true,
            color: level === 1 ? ROSE_ACCENT : INK_PRIMARY
          })
        })
      );
      continue;
    }
    if (blk.kind === "table" && blk.rows && blk.rows.length > 0) {
      children.push(buildTableElement(blk, blockInlines));
      children.push(
        new Paragraph({
          spacing: { before: 0, after: 140 },
          children: []
        })
      );
      if (frame?.note) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 120 },
            indent: { left: 240 },
            children: [
              new TextRun({
                text: `Ghi ch\xFA: ${frame.note}`,
                font: DEFAULT_FONT,
                size: 19,
                italics: true,
                color: INK_MUTED
              })
            ]
          })
        );
      }
      continue;
    }
    if (blk.kind === "code") {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120, line: 276 },
          shading: { type: ShadingType.CLEAR, color: "auto", fill: "F7F2F4" },
          border: {
            top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 4 },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 4 },
            left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 6 },
            right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_ROSE, space: 6 }
          },
          children: [
            new TextRun({
              text: blk.text,
              font: "Consolas",
              size: 19,
              color: INK_PRIMARY
            })
          ]
        })
      );
      continue;
    }
    if (blk.kind === "list-item") {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 40, after: 60, line: 312 },
          shading: frameStyle ? { type: ShadingType.CLEAR, color: "auto", fill: frameStyle.bg } : void 0,
          children: buildStyledTextRuns(blk.text, blockInlines, {
            size: 22,
            color: INK_PRIMARY
          })
        })
      );
      if (frame?.note) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 80 },
            indent: { left: 420 },
            children: [
              new TextRun({
                text: `Ghi ch\xFA: ${frame.note}`,
                font: DEFAULT_FONT,
                size: 19,
                italics: true,
                color: INK_MUTED
              })
            ]
          })
        );
      }
      continue;
    }
    children.push(
      new Paragraph({
        spacing: { before: 60, after: 110, line: 320 },
        shading: frameStyle ? { type: ShadingType.CLEAR, color: "auto", fill: frameStyle.bg } : void 0,
        border: frameStyle ? {
          left: {
            style: BorderStyle.SINGLE,
            size: 16,
            color: frameStyle.border,
            space: 8
          }
        } : void 0,
        children: buildStyledTextRuns(blk.text, blockInlines, {
          size: 22,
          color: INK_PRIMARY
        })
      })
    );
    if (frame?.note) {
      children.push(
        new Paragraph({
          spacing: { before: 0, after: 100 },
          indent: { left: 240 },
          children: [
            new TextRun({
              text: `Ghi ch\xFA: ${frame.note}`,
              font: DEFAULT_FONT,
              size: 19,
              italics: true,
              color: INK_MUTED
            })
          ]
        })
      );
    }
  }
  return children;
}
function wrapA4WordDocument(children) {
  return new Document({
    styles: {
      default: {
        document: {
          run: {
            font: DEFAULT_FONT,
            size: 22,
            color: INK_PRIMARY
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            // A4
            margin: { top: 1200, bottom: 1200, left: 1300, right: 1300 }
          }
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: "Trang ",
                    font: DEFAULT_FONT,
                    size: 18,
                    color: INK_MUTED
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: DEFAULT_FONT,
                    size: 18,
                    color: INK_MUTED
                  })
                ]
              })
            ]
          })
        },
        children
      }
    ]
  });
}
async function buildDocxBuffer(doc, frameMarks = [], inlineMarks = []) {
  const children = buildDocumentChildren(doc, frameMarks, inlineMarks);
  return Packer.toBuffer(wrapA4WordDocument(children));
}
async function buildMergedDocxBuffer(docs, frameMarks = [], inlineMarks = []) {
  const allChildren = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 0, after: 100 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 14, color: ROSE_ACCENT, space: 6 }
      },
      children: [
        new TextRun({
          text: `T\u1ED4NG H\u1EE2P ${docs.length} T\xC0I LI\u1EC6U`,
          font: DEFAULT_FONT,
          size: 38,
          bold: true,
          color: INK_PRIMARY
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 40, after: 200 },
      children: [
        new TextRun({
          text: "H\u1EE3p nh\u1EA5t & chu\u1EA9n h\xF3a sang Word (.docx) b\u1EDFi DocLens",
          font: DEFAULT_FONT,
          size: 19,
          italics: true,
          color: INK_MUTED
        })
      ]
    }),
    ...docs.map(
      (d, idx) => new Paragraph({
        bullet: { level: 0 },
        spacing: { before: 30, after: 50 },
        children: [
          new TextRun({
            text: `${idx + 1}. ${d.fileName}`,
            font: DEFAULT_FONT,
            size: 22,
            bold: true,
            color: INK_PRIMARY
          }),
          new TextRun({
            text: `  (${d.wordCount.toLocaleString("vi-VN")} t\u1EEB)`,
            font: DEFAULT_FONT,
            size: 19,
            color: INK_MUTED
          })
        ]
      })
    ),
    new Paragraph({ children: [new PageBreak()] })
  ];
  docs.forEach((doc, idx) => {
    if (idx > 0) {
      allChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
    allChildren.push(...buildDocumentChildren(doc, frameMarks, inlineMarks));
  });
  return Packer.toBuffer(wrapA4WordDocument(allChildren));
}

// server/ai/voiceService.ts
function getGeminiKey() {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}
function getGroqKey() {
  return (process.env.GROQ_API_KEY || "").trim();
}
function getOpenRouterKey() {
  return (process.env.OPENROUTER_API_KEY || "").trim();
}
function getMistralKey() {
  return (process.env.MISTRAL_API_KEY || "").trim();
}
function stripThinking(raw) {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}
async function transcribeAudioBuffer(buffer, mimeType, fileName) {
  reloadLocalEnv();
  const groqKey = getGroqKey();
  const cleanMime = (mimeType || "audio/webm").split(";")[0].trim();
  if (groqKey) {
    const form = new FormData();
    const uint8 = new Uint8Array(buffer);
    form.append("file", new Blob([uint8], { type: cleanMime }), fileName);
    form.append("model", "whisper-large-v3-turbo");
    form.append("language", "vi");
    form.append("response_format", "json");
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form
    });
    if (res.ok) {
      const data = await res.json();
      const transcript = (data.text ?? "").trim();
      if (transcript) {
        return { transcript, engine: "whisper-large-v3-turbo (Groq)" };
      }
    }
  }
  const geminiKey = getGeminiKey();
  if (geminiKey) {
    const model = "gemini-3.8-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "H\xE3y ch\xE9p l\u1EA1i CH\xCDNH X\xC1C t\u1EEBng t\u1EEB ti\u1EBFng Vi\u1EC7t (ho\u1EB7c ngo\u1EA1i ng\u1EEF n\u1EBFu c\xF3) trong \u0111o\u1EA1n ghi \xE2m n\xE0y. Ch\u1EC9 tr\u1EA3 v\u1EC1 v\u0103n b\u1EA3n l\u1EDDi n\xF3i thu\u1EA7n t\xFAy, kh\xF4ng th\xEAm gi\u1EA3i th\xEDch hay d\u1EA5u ngo\u1EB7c k\xE9p."
              },
              {
                inline_data: {
                  mime_type: cleanMime,
                  data: buffer.toString("base64")
                }
              }
            ]
          }
        ],
        generationConfig: { temperature: 0 }
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        `Kh\xF4ng th\u1EC3 nh\u1EADn di\u1EC7n gi\u1ECDng n\xF3i (${data.error?.message ?? res.status}).`
      );
    }
    const transcript = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
    if (transcript) {
      return { transcript, engine: `${model} (Gemini Audio)` };
    }
    throw new Error("Kh\xF4ng nghe r\xF5 n\u1ED9i dung trong \u0111o\u1EA1n ghi \xE2m.");
  }
  throw new Error(
    "M\xE1y ch\u1EE7 ch\u01B0a c\xF3 engine chuy\u1EC3n gi\u1ECDng n\xF3i (c\u1EA7n GROQ_API_KEY ho\u1EB7c GEMINI_API_KEY)."
  );
}
function buildTrainedSystemPrompt(req) {
  const { modelConfig, allowActions, todayKey } = req;
  const sections = [
    `B\u1EA1n l\xE0 tr\u1EE3 l\xFD c\xE1 nh\xE2n t\xEAn "${modelConfig.name}". H\xF4m nay l\xE0 ng\xE0y ${todayKey} (m\xFAi gi\u1EDD Asia/Ho_Chi_Minh).`,
    modelConfig.systemPrompt.trim() || "Tr\u1EA3 l\u1EDDi ng\u1EAFn g\u1ECDn, t\u1EF1 nhi\xEAn, h\u1EEFu \xEDch b\u1EB1ng ti\u1EBFng Vi\u1EC7t."
  ];
  if (modelConfig.knowledge?.trim()) {
    sections.push(`TRI TH\u1EE8C & QUY T\u1EAEC RI\xCANG \u0110\xC3 N\u1EA0P:
${modelConfig.knowledge.trim()}`);
  }
  if (modelConfig.voiceSamples && modelConfig.voiceSamples.length > 0) {
    const sampleLines = modelConfig.voiceSamples.slice(-20).map((s) => `- "${s.transcript}" => nh\xE3n/\xFD \u0111\u1ECBnh: ${s.label}`).join("\n");
    sections.push(
      `M\u1EAAU C\xC2U GI\u1ECCNG N\xD3I \u0110\xC3 G\xC1N NH\xC3N (h\u1ECDc c\xE1ch hi\u1EC3u \xFD ng\u01B0\u1EDDi d\xF9ng):
${sampleLines}`
    );
  }
  if (modelConfig.examples && modelConfig.examples.length > 0) {
    const exLines = modelConfig.examples.slice(-20).map((ex, i) => `V\xED d\u1EE5 ${i + 1}:
Ng\u01B0\u1EDDi d\xF9ng: ${ex.input}
Tr\u1EA3 l\u1EDDi chu\u1EA9n: ${ex.output}`).join("\n\n");
    sections.push(
      `V\xCD D\u1EE4 HU\u1EA4N LUY\u1EC6N (b\xE1m s\xE1t v\u0103n phong v\xE0 c\xE1ch tr\u1EA3 l\u1EDDi n\xE0y):
${exLines}`
    );
  }
  if (allowActions) {
    sections.push(
      [
        "CH\u1EBE \u0110\u1ED8 TH\u1EF0C THI L\u1EC6NH:",
        "B\u1EAET BU\u1ED8C ch\u1EC9 tr\u1EA3 v\u1EC1 JSON h\u1EE3p l\u1EC7 theo schema sau (kh\xF4ng k\xE8m ch\u1EEF n\xE0o ngo\xE0i JSON):",
        '{"reply":"c\xE2u tr\u1EA3 l\u1EDDi t\u1EF1 nhi\xEAn ng\u1EAFn g\u1ECDn b\u1EB1ng ti\u1EBFng Vi\u1EC7t (ph\xF9 h\u1EE3p \u0111\u1ECDc th\xE0nh ti\u1EBFng)","intent":"chat"|"create_task"|"create_event","action":{...}}',
        '- N\u1EBFu ng\u01B0\u1EDDi d\xF9ng mu\u1ED1n t\u1EA1o vi\u1EC7c / nh\u1EAFc vi\u1EC7c / todo: intent="create_task", action={"type":"create_task","title":"t\xEAn vi\u1EC7c ng\u1EAFn g\u1ECDn","dueDate":"YYYY-MM-DD ho\u1EB7c \u0111\u1EC3 tr\u1ED1ng","priority":"low"|"medium"|"high"|"urgent","notes":"t\xF9y ch\u1ECDn"}.',
        '- N\u1EBFu ng\u01B0\u1EDDi d\xF9ng mu\u1ED1n \u0111\u1EB7t l\u1ECBch / h\u1EB9n gi\u1EDD / h\u1ECDp: intent="create_event", action={"type":"create_event","title":"t\xEAn s\u1EF1 ki\u1EC7n","dateKey":"YYYY-MM-DD","startTime":"HH:mm","endTime":"HH:mm","notes":"t\xF9y ch\u1ECDn"}.',
        '- N\u1EBFu ch\u1EC9 h\u1ECFi \u0111\xE1p / tr\xF2 chuy\u1EC7n b\xECnh th\u01B0\u1EDDng: intent="chat", b\u1ECF tr\u01B0\u1EDDng action.'
      ].join("\n")
    );
  }
  return sections.join("\n\n");
}
function parseActionResponse(rawText, allowActions, todayKey) {
  const cleaned = stripThinking(rawText);
  if (!allowActions) {
    return { reply: cleaned, intent: "chat" };
  }
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(candidate.slice(start, end + 1));
      const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : "\u0110\xE3 ghi nh\u1EADn y\xEAu c\u1EA7u c\u1EE7a b\u1EA1n.";
      if (parsed.intent === "create_task" && parsed.action) {
        const title = typeof parsed.action.title === "string" ? parsed.action.title.trim() : "";
        if (title) {
          const prio = parsed.action.priority;
          const validPrio = prio === "low" || prio === "medium" || prio === "high" || prio === "urgent" ? prio : "medium";
          const dueDate = typeof parsed.action.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.action.dueDate.trim()) ? parsed.action.dueDate.trim() : void 0;
          return {
            reply,
            intent: "create_task",
            action: {
              type: "create_task",
              title,
              dueDate,
              priority: validPrio,
              notes: typeof parsed.action.notes === "string" ? parsed.action.notes.trim() || void 0 : void 0
            }
          };
        }
      }
      if (parsed.intent === "create_event" && parsed.action) {
        const title = typeof parsed.action.title === "string" ? parsed.action.title.trim() : "";
        if (title) {
          const dateKey = typeof parsed.action.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.action.dateKey.trim()) ? parsed.action.dateKey.trim() : todayKey;
          const startTime = typeof parsed.action.startTime === "string" && /^\d{2}:\d{2}$/.test(parsed.action.startTime.trim()) ? parsed.action.startTime.trim() : "09:00";
          const endTime = typeof parsed.action.endTime === "string" && /^\d{2}:\d{2}$/.test(parsed.action.endTime.trim()) ? parsed.action.endTime.trim() : "10:00";
          return {
            reply,
            intent: "create_event",
            action: {
              type: "create_event",
              title,
              dateKey,
              startTime,
              endTime,
              notes: typeof parsed.action.notes === "string" ? parsed.action.notes.trim() || void 0 : void 0
            }
          };
        }
      }
      return { reply, intent: "chat" };
    } catch {
    }
  }
  return { reply: cleaned, intent: "chat" };
}
async function runPersonalModelChat(req) {
  reloadLocalEnv();
  const allowActions = Boolean(req.allowActions);
  const system = buildTrainedSystemPrompt(req);
  const turns = [
    ...(req.history ?? []).slice(-10),
    { role: "user", content: req.message.trim() }
  ];
  const geminiKey = getGeminiKey();
  if (geminiKey) {
    const model = "gemini-3.8-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res2 = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.map((t) => ({
          role: t.role === "assistant" ? "model" : "user",
          parts: [{ text: t.content }]
        })),
        generationConfig: {
          temperature: allowActions ? 0.2 : 0.45
        }
      })
    });
    const data2 = await res2.json().catch(() => ({}));
    if (!res2.ok) {
      throw new Error(
        `L\u1ED7i g\u1ECDi Gemini (${data2.error?.message ?? res2.status}).`
      );
    }
    const text2 = data2.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
    const parsed2 = parseActionResponse(text2, allowActions, req.todayKey);
    return { ...parsed2, modelUsed: model };
  }
  const groqKey = getGroqKey();
  const openRouterKey = getOpenRouterKey();
  const mistralKey = getMistralKey();
  const compat = groqKey ? {
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    key: groqKey,
    model: "qwen/qwen3.8-27b"
  } : openRouterKey ? {
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    key: openRouterKey,
    model: "openrouter/free"
  } : mistralKey ? {
    endpoint: "https://api.mistral.ai/v1/chat/completions",
    key: mistralKey,
    model: "mistral-large-latest"
  } : null;
  if (!compat) {
    throw new Error(
      "M\xE1y ch\u1EE7 ch\u01B0a c\xF3 c\u1EA5u h\xECnh AI (c\u1EA7n GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY ho\u1EB7c MISTRAL_API_KEY)."
    );
  }
  const res = await fetch(compat.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${compat.key}`
    },
    body: JSON.stringify({
      model: compat.model,
      temperature: allowActions ? 0.2 : 0.45,
      messages: [{ role: "system", content: system }, ...turns]
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `L\u1ED7i g\u1ECDi AI (${data.error?.message ?? res.status}).`
    );
  }
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  const parsed = parseActionResponse(text, allowActions, req.todayKey);
  return { ...parsed, modelUsed: compat.model };
}

// server/middleware/auth.ts
import crypto2 from "node:crypto";
import { createClient } from "@supabase/supabase-js";
var cfJwksCache = /* @__PURE__ */ new Map();
function isProductionCloud() {
  return Boolean(process.env.VERCEL || process.env.NODE_ENV === "production");
}
function isAuthEnforced() {
  return process.env.REQUIRE_AUTH === "true" || Boolean(
    (process.env.SUPABASE_URL ?? "").trim() && (process.env.SUPABASE_ANON_KEY ?? "").trim()
  );
}
function decodeBase64UrlJson(segment) {
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function getAllowedUserIds() {
  const raw = (process.env.ALLOWED_USER_IDS ?? "").trim();
  if (!raw) return /* @__PURE__ */ new Set();
  return new Set(
    raw.split(",").map((s) => s.trim()).filter(Boolean)
  );
}
function extractJwtAal(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return "aal1";
  const payload = decodeBase64UrlJson(parts[1]);
  return payload?.aal === "aal2" ? "aal2" : "aal1";
}
async function fetchCloudflareJwks(teamDomain) {
  const now = Date.now();
  const cached = cfJwksCache.get(teamDomain);
  if (cached && cached.expiresAt > now) {
    return cached.keys;
  }
  const certsUrl = `https://${teamDomain}/cdn-cgi/access/certs`;
  const res = await fetch(certsUrl);
  if (!res.ok) {
    throw new Error("Kh\xF4ng th\u1EC3 t\u1EA3i ch\u1EE9ng ch\u1EC9 Cloudflare Access.");
  }
  const data = await res.json();
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cfJwksCache.set(teamDomain, {
    keys,
    expiresAt: now + 60 * 60 * 1e3
    // 1 hour cache
  });
  return keys;
}
async function verifyCloudflareAccessJwt(token, teamDomain, expectedAud) {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);
  if (!header || !payload || header.alg !== "RS256" || !header.kid) {
    return false;
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    return false;
  }
  if (typeof payload.nbf === "number" && payload.nbf > nowSec + 30) {
    return false;
  }
  const expectedIssuer = `https://${teamDomain}`;
  if (payload.iss !== expectedIssuer) {
    return false;
  }
  const audList = Array.isArray(payload.aud) ? payload.aud : typeof payload.aud === "string" ? [payload.aud] : [];
  if (!audList.includes(expectedAud)) {
    return false;
  }
  const keys = await fetchCloudflareJwks(teamDomain);
  const jwk = keys.find((k) => k.kid === header.kid && k.kty === "RSA");
  if (!jwk) return false;
  const publicKey = crypto2.createPublicKey({
    key: jwk,
    format: "jwk"
  });
  const signedData = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
  const signature = Buffer.from(signatureB64, "base64url");
  return crypto2.verify("RSA-SHA256", signedData, publicKey, signature);
}
async function requireAllowedUser(req, res, next) {
  const cfTeamDomain = (process.env.CF_ACCESS_TEAM_DOMAIN ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const cfAud = (process.env.CF_ACCESS_AUD ?? "").trim();
  if (cfTeamDomain && cfAud) {
    const cfToken = (req.header("Cf-Access-Jwt-Assertion") ?? "").trim();
    if (!cfToken) {
      res.status(401).json({
        error: "Thi\u1EBFu x\xE1c th\u1EF1c l\u1EDBp b\u1EA3o v\u1EC7 Cloudflare Access."
      });
      return;
    }
    try {
      const ok = await verifyCloudflareAccessJwt(cfToken, cfTeamDomain, cfAud);
      if (!ok) {
        res.status(403).json({
          error: "Ch\u1EE9ng th\u1EF1c Cloudflare Access kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c \u0111\xE3 h\u1EBFt h\u1EA1n."
        });
        return;
      }
    } catch {
      res.status(503).json({
        error: "Kh\xF4ng th\u1EC3 x\xE1c minh ch\u1EE9ng th\u1EF1c l\u1EDBp b\u1EA3o v\u1EC7 bi\xEAn."
      });
      return;
    }
  }
  if (!isAuthEnforced()) {
    req.authUser = {
      id: "local-dev",
      email: "local@dev",
      aal: "aal1"
    };
    next();
    return;
  }
  const supabaseUrl = (process.env.SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY ?? "").trim();
  const allowedIds = getAllowedUserIds();
  if (!supabaseUrl || !supabaseAnonKey || allowedIds.size === 0) {
    res.status(503).json({
      error: "H\u1EC7 th\u1ED1ng x\xE1c th\u1EF1c ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5u h\xECnh \u0111\u1EA7y \u0111\u1EE7 tr\xEAn m\xE1y ch\u1EE7."
    });
    return;
  }
  const authHeader = (req.header("Authorization") ?? "").trim();
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim() ?? "";
  if (!token) {
    res.status(401).json({ error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 ti\u1EBFp t\u1EE5c." });
    return;
  }
  try {
    const client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({
        error: "Phi\xEAn \u0111\u0103ng nh\u1EADp kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c \u0111\xE3 h\u1EBFt h\u1EA1n."
      });
      return;
    }
    if (!allowedIds.has(data.user.id)) {
      res.status(403).json({
        error: "T\xE0i kho\u1EA3n n\xE0y kh\xF4ng n\u1EB1m trong danh s\xE1ch \u0111\u01B0\u1EE3c ph\xE9p truy c\u1EADp."
      });
      return;
    }
    const aal = extractJwtAal(token);
    if (process.env.REQUIRE_MFA === "true" && aal !== "aal2") {
      res.status(403).json({
        error: "Y\xEAu c\u1EA7u x\xE1c th\u1EF1c 2 l\u1EDBp (MFA).",
        code: "MFA_REQUIRED"
      });
      return;
    }
    req.authUser = {
      id: data.user.id,
      email: data.user.email ?? "",
      aal
    };
    next();
  } catch {
    res.status(401).json({ error: "Kh\xF4ng th\u1EC3 x\xE1c minh phi\xEAn \u0111\u0103ng nh\u1EADp." });
  }
}

// server/middleware/rateLimit.ts
import { rateLimit } from "express-rate-limit";
var apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Qu\xE1 nhi\u1EC1u y\xEAu c\u1EA7u trong th\u1EDDi gian ng\u1EAFn. Vui l\xF2ng th\u1EED l\u1EA1i sau \xEDt ph\xFAt."
  }
});
var aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1e3,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "\u0110\xE3 ch\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi AI t\u1EA1m th\u1EDDi. Vui l\xF2ng \u0111\u1EE3i \xEDt ph\xFAt r\u1ED3i th\u1EED l\u1EA1i."
  }
});
var uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1e3,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "\u0110\xE3 ch\u1EA1m gi\u1EDBi h\u1EA1n t\u1EA3i file l\xEAn t\u1EA1m th\u1EDDi. Vui l\xF2ng \u0111\u1EE3i \xEDt ph\xFAt r\u1ED3i th\u1EED l\u1EA1i."
  }
});

// server/middleware/uploadSecurity.ts
import { fileTypeFromFile } from "file-type";
var BLOCKED_MIMES = /* @__PURE__ */ new Set([
  "application/x-msdownload",
  "application/x-dosexec",
  "application/x-elf",
  "application/x-mach-binary",
  "application/x-sh",
  "application/x-shellscript",
  "text/html",
  "image/svg+xml",
  "application/javascript",
  "text/javascript"
]);
var EXPECTED_MIMES_BY_EXT = {
  ".pdf": ["application/pdf"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".webp": ["image/webp"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/x-zip-compressed"
  ],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/x-zip-compressed"
  ],
  ".doc": ["application/x-cfb", "application/msword"],
  ".xls": ["application/x-cfb", "application/vnd.ms-excel"]
};
var TEXT_EXTENSIONS = /* @__PURE__ */ new Set([".txt", ".md", ".csv", ".rtf", ".json"]);
async function validateUploadedFileMagicBytes(filePath, ext) {
  const normalizedExt = ext.toLowerCase();
  const detected = await fileTypeFromFile(filePath);
  if (detected && BLOCKED_MIMES.has(detected.mime)) {
    throw new Error(`Lo\u1EA1i t\u1EC7p kh\xF4ng \u0111\u01B0\u1EE3c ph\xE9p v\xEC l\xFD do b\u1EA3o m\u1EADt (${detected.mime}).`);
  }
  const expected = EXPECTED_MIMES_BY_EXT[normalizedExt];
  if (expected) {
    if (!detected) {
      throw new Error(
        `N\u1ED9i dung t\u1EC7p kh\xF4ng kh\u1EDBp v\u1EDBi \u0111\u1ECBnh d\u1EA1ng ${normalizedExt}. Vui l\xF2ng ki\u1EC3m tra l\u1EA1i file.`
      );
    }
    if (!expected.includes(detected.mime)) {
      throw new Error(
        `Ch\u1EEF k\xFD nh\u1ECB ph\xE2n (${detected.mime}) kh\xF4ng kh\u1EDBp v\u1EDBi ph\u1EA7n m\u1EDF r\u1ED9ng ${normalizedExt}.`
      );
    }
    return;
  }
  if (TEXT_EXTENSIONS.has(normalizedExt)) {
    if (detected) {
      throw new Error(
        `T\u1EC7p v\u0103n b\u1EA3n ${normalizedExt} l\u1EA1i ch\u1EE9a d\u1EEF li\u1EC7u nh\u1ECB ph\xE2n kh\xF4ng h\u1EE3p l\u1EC7 (${detected.mime}).`
      );
    }
    return;
  }
  throw new Error(`\u0110\u1ECBnh d\u1EA1ng ${normalizedExt || "(kh\xF4ng r\xF5)"} ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3.`);
}

// server/middleware/validate.ts
import { z } from "zod";
var blockSchema = z.object({
  id: z.string().min(1).max(128),
  kind: z.string().min(1).max(64),
  text: z.string().max(1e5),
  rows: z.array(z.array(z.string().max(1e4)).max(200)).max(2e3).optional()
}).passthrough();
var frameMarkSchema = z.object({
  id: z.string().min(1).max(128),
  docId: z.string().min(1).max(128),
  blockId: z.string().min(1).max(128),
  color: z.enum(["yellow", "green", "blue", "pink"]),
  note: z.string().max(5e3).optional(),
  createdAt: z.string().max(64)
}).passthrough();
var inlineMarkSchema = z.object({
  id: z.string().min(1).max(128),
  docId: z.string().min(1).max(128),
  blockId: z.string().min(1).max(128),
  text: z.string().max(2e3),
  style: z.enum(["highlight", "bold", "bold-highlight"]),
  color: z.enum(["yellow", "green", "blue", "pink"]),
  createdAt: z.string().max(64)
}).passthrough();
var exportDocumentPayloadSchema = z.object({
  id: z.string().max(128).optional(),
  fileName: z.string().min(1).max(255),
  extension: z.string().max(20),
  wordCount: z.number().nonnegative().max(5e6),
  blocks: z.array(blockSchema).max(1e4)
}).passthrough();
var openLocalSchema = z.object({
  filePath: z.string().min(1).max(1024)
});
var exportDocxSchema = z.object({
  document: exportDocumentPayloadSchema,
  frameMarks: z.array(frameMarkSchema).max(5e3).optional().default([]),
  inlineMarks: z.array(inlineMarkSchema).max(1e4).optional().default([])
});
var exportMergedDocxSchema = z.object({
  documents: z.array(exportDocumentPayloadSchema).min(1).max(30),
  frameMarks: z.array(frameMarkSchema).max(1e4).optional().default([]),
  inlineMarks: z.array(inlineMarkSchema).max(2e4).optional().default([])
});
var aiDocSchema = z.object({
  fileName: z.string().min(1).max(255),
  blocks: z.array(
    z.object({
      id: z.string().min(1).max(128),
      kind: z.string().min(1).max(64),
      text: z.string().max(1e5),
      rows: z.array(z.array(z.string().max(1e4)).max(200)).max(1e3).optional()
    })
  ).max(5e3)
});
var aiAnalyzeSchema = z.object({
  provider: z.string().max(64).optional(),
  groundingMode: z.enum(["internal-only", "with-web-sources"]).optional(),
  action: z.enum(["summarize", "auto-frame", "explain-selection", "ask"]),
  question: z.string().max(8e3).optional(),
  selectedText: z.string().max(8e3).optional(),
  history: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(1e4)
    })
  ).max(40).optional(),
  document: aiDocSchema,
  documents: z.array(aiDocSchema).max(30).optional()
});
var voiceChatSchema = z.object({
  message: z.string().min(1).max(4e3),
  history: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(4e3)
    })
  ).max(20).optional(),
  modelConfig: z.object({
    name: z.string().min(1).max(120),
    systemPrompt: z.string().max(6e3),
    knowledge: z.string().max(2e4).optional(),
    examples: z.array(
      z.object({
        input: z.string().max(2e3),
        output: z.string().max(2e3)
      })
    ).max(50).optional(),
    voiceSamples: z.array(
      z.object({
        transcript: z.string().max(1e3),
        label: z.string().max(120)
      })
    ).max(50).optional()
  }),
  allowActions: z.boolean().optional(),
  todayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "D\u1EEF li\u1EC7u g\u1EEDi l\xEAn kh\xF4ng h\u1EE3p l\u1EC7."
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}

// server/index.ts
reloadLocalEnv();
var app = express();
var PORT = Number(process.env.PORT) || 3001;
function getLocalCorpusDir() {
  if (isProductionCloud()) return "";
  return (process.env.LOCAL_CORPUS_DIR ?? "").trim();
}
var SUPPORTED_EXTENSIONS = /* @__PURE__ */ new Set([
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".txt",
  ".md",
  ".rtf",
  ".json"
]);
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "same-origin" }
  })
);
function getAllowedOrigins() {
  const configured = (process.env.ALLOWED_ORIGINS ?? "").trim();
  const origins = configured ? configured.split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean) : [];
  if (!isProductionCloud()) {
    origins.push("http://localhost:5173", "http://127.0.0.1:5173");
  }
  return new Set(origins);
}
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed = getAllowedOrigins();
      const normalized = origin.replace(/\/+$/, "");
      if (allowed.has(normalized)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true
  })
);
var smallJson = express.json({ limit: "2mb" });
var largeJson = express.json({ limit: "10mb" });
app.use(smallJson);
var uploadDir = path3.join(os.tmpdir(), "doclens-uploads");
var storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    await fs2.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path3.extname(file.originalname).toLowerCase();
    cb(null, `upload-${safeSuffix}${ext}`);
  }
});
var upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }
});
var audioUpload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }
});
var ALLOWED_AUDIO_EXTS = /* @__PURE__ */ new Set([
  ".webm",
  ".mp4",
  ".m4a",
  ".mp3",
  ".wav",
  ".ogg",
  ".aac"
]);
function isPathWithinDirectory(targetPath, rootDir) {
  const resolvedRoot = path3.resolve(rootDir);
  const resolvedTarget = path3.resolve(targetPath);
  const rel = path3.relative(resolvedRoot, resolvedTarget);
  return rel !== "" && !rel.startsWith("..") && !path3.isAbsolute(rel);
}
async function scanDirectoryTree(dirPath) {
  const dirName = path3.basename(dirPath);
  const entries = await fs2.readdir(dirPath, { withFileTypes: true });
  const children = [];
  let totalFiles = 0;
  entries.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) {
      return a.isDirectory() ? -1 : 1;
    }
    return a.name.localeCompare(b.name, "vi", { numeric: true });
  });
  for (const entry of entries) {
    if (entry.name.startsWith("~") || entry.name.startsWith(".")) {
      continue;
    }
    const fullPath = path3.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const sub = await scanDirectoryTree(fullPath);
      if (sub.node && sub.count > 0) {
        children.push(sub.node);
        totalFiles += sub.count;
      }
    } else if (entry.isFile()) {
      const ext = path3.extname(entry.name).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(ext)) continue;
      const stat = await fs2.stat(fullPath);
      children.push({
        name: entry.name,
        path: fullPath,
        isDirectory: false,
        extension: ext,
        size: stat.size
      });
      totalFiles += 1;
    }
  }
  return {
    node: {
      name: dirName,
      path: dirPath,
      isDirectory: true,
      children,
      fileCount: totalFiles
    },
    count: totalFiles
  };
}
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});
app.use("/api/library", apiLimiter, requireAllowedUser);
app.use("/api/documents", apiLimiter, requireAllowedUser);
app.use("/api/ai", apiLimiter, requireAllowedUser);
app.use("/api/voice", apiLimiter, requireAllowedUser);
app.get("/api/library/tree", async (req, res) => {
  const allowedRoot = getLocalCorpusDir();
  if (isProductionCloud() || !allowedRoot) {
    res.json({
      rootPath: "",
      totalFiles: 0,
      tree: null,
      cloudMode: true
    });
    return;
  }
  const explicitDir = typeof req.query.dir === "string" ? req.query.dir.trim() : "";
  const requestedRoot = explicitDir || allowedRoot;
  try {
    const resolvedAllowed = path3.resolve(allowedRoot);
    const resolvedRequested = path3.resolve(requestedRoot);
    if (resolvedRequested !== resolvedAllowed && !isPathWithinDirectory(resolvedRequested, resolvedAllowed)) {
      res.status(403).json({
        error: "Ch\u1EC9 \u0111\u01B0\u1EE3c ph\xE9p duy\u1EC7t th\u01B0 m\u1EE5c n\u1EB1m trong ph\u1EA1m vi LOCAL_CORPUS_DIR \u0111\xE3 c\u1EA5u h\xECnh."
      });
      return;
    }
    const stat = await fs2.stat(resolvedRequested);
    if (!stat.isDirectory()) {
      res.status(400).json({ error: "\u0110\u01B0\u1EDDng d\u1EABn kh\xF4ng ph\u1EA3i l\xE0 th\u01B0 m\u1EE5c h\u1EE3p l\u1EC7." });
      return;
    }
    const scanned = await scanDirectoryTree(resolvedRequested);
    res.json({
      rootPath: resolvedRequested,
      totalFiles: scanned.count,
      tree: scanned.node
    });
  } catch (err) {
    const code = err?.code;
    if (code === "ENOENT") {
      res.json({
        rootPath: "",
        totalFiles: 0,
        tree: null
      });
      return;
    }
    res.status(404).json({
      error: "Kh\xF4ng t\xECm th\u1EA5y ho\u1EB7c kh\xF4ng th\u1EC3 truy c\u1EADp th\u01B0 m\u1EE5c."
    });
  }
});
app.post(
  "/api/documents/open-local",
  validateBody(openLocalSchema),
  async (req, res) => {
    const allowedRoot = getLocalCorpusDir();
    if (isProductionCloud() || !allowedRoot) {
      res.status(403).json({
        error: "T\xEDnh n\u0103ng \u0111\u1ECDc file c\u1EE5c b\u1ED9 b\u1ECB t\u1EAFt tr\xEAn m\xF4i tr\u01B0\u1EDDng cloud."
      });
      return;
    }
    try {
      const { filePath } = req.body;
      const resolved = path3.resolve(filePath);
      if (!isPathWithinDirectory(resolved, allowedRoot)) {
        res.status(403).json({
          error: "\u0110\u01B0\u1EDDng d\u1EABn file n\u1EB1m ngo\xE0i th\u01B0 m\u1EE5c LOCAL_CORPUS_DIR \u0111\u01B0\u1EE3c ph\xE9p."
        });
        return;
      }
      const ext = path3.extname(resolved).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: `\u0110\u1ECBnh d\u1EA1ng ${ext || "(kh\xF4ng r\xF5)"} ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3.`
        });
        return;
      }
      const parsed = await parseDocumentFromPath(resolved);
      res.json({ document: parsed });
    } catch {
      res.status(500).json({
        error: "Kh\xF4ng th\u1EC3 \u0111\u1ECDc n\u1ED9i dung t\xE0i li\u1EC7u c\u1EE5c b\u1ED9."
      });
    }
  }
);
app.post(
  "/api/documents/upload",
  uploadLimiter,
  upload.array("files", 30),
  async (req, res) => {
    const uploadedFiles = req.files ?? [];
    if (uploadedFiles.length === 0) {
      res.status(400).json({ error: "Ch\u01B0a c\xF3 file n\xE0o \u0111\u01B0\u1EE3c t\u1EA3i l\xEAn." });
      return;
    }
    const results = [];
    const errors = [];
    const forceVisionOcr = req.query.ocr === "true" || req.body?.ocr === "true";
    for (const file of uploadedFiles) {
      let originalName = path3.basename(file.originalname);
      try {
        const decoded = Buffer.from(originalName, "latin1").toString("utf8");
        if (!decoded.includes("\uFFFD")) {
          originalName = path3.basename(decoded);
        }
      } catch {
      }
      const ext = path3.extname(originalName).toLowerCase();
      try {
        if (!SUPPORTED_EXTENSIONS.has(ext)) {
          throw new Error(`\u0110\u1ECBnh d\u1EA1ng ${ext || "(kh\xF4ng r\xF5)"} ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3.`);
        }
        await validateUploadedFileMagicBytes(file.path, ext);
        const doc = await parseDocumentFromPath(file.path, originalName, {
          forceVisionOcr
        });
        doc.filePath = void 0;
        results.push(doc);
      } catch (err) {
        errors.push({
          fileName: originalName,
          message: err instanceof Error ? err.message : "L\u1ED7i gi\u1EA3i m\xE3 file"
        });
      } finally {
        await fs2.unlink(file.path).catch(() => void 0);
      }
    }
    res.json({ documents: results, errors });
  }
);
app.post(
  "/api/documents/export-docx",
  largeJson,
  validateBody(exportDocxSchema),
  async (req, res) => {
    try {
      const body = req.body;
      const buffer = await buildDocxBuffer(
        {
          id: body.document.id ?? "doc-export",
          fileName: body.document.fileName,
          extension: body.document.extension,
          wordCount: body.document.wordCount,
          blocks: body.document.blocks
        },
        body.frameMarks,
        body.inlineMarks
      );
      const baseName = body.document.fileName.replace(/\.[^.]+$/, "") || "tai-lieu";
      const safeAscii = baseName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "tai-lieu";
      const utf8FileName = encodeURIComponent(`${baseName}.docx`);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeAscii}.docx"; filename*=UTF-8''${utf8FileName}`
      );
      res.setHeader("Content-Length", String(buffer.length));
      res.send(buffer);
    } catch {
      res.status(500).json({ error: "Kh\xF4ng th\u1EC3 chuy\u1EC3n sang file Word." });
    }
  }
);
app.post(
  "/api/documents/export-docx-merged",
  largeJson,
  validateBody(exportMergedDocxSchema),
  async (req, res) => {
    try {
      const body = req.body;
      const buffer = await buildMergedDocxBuffer(
        body.documents,
        body.frameMarks,
        body.inlineMarks
      );
      const fileName = `Tong-hop-${body.documents.length}-tai-lieu.docx`;
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
      );
      res.setHeader("Content-Length", String(buffer.length));
      res.send(buffer);
    } catch {
      res.status(500).json({ error: "Kh\xF4ng th\u1EC3 g\u1ED9p c\xE1c t\xE0i li\u1EC7u sang Word." });
    }
  }
);
app.get("/api/ai/providers", (_req, res) => {
  res.json({ providers: listAIProviders() });
});
app.get("/api/ai/status", (_req, res) => {
  const providers = listAIProviders();
  res.json({
    configured: providers.some((p) => p.id !== "ollama-local" && p.configured),
    providers
  });
});
function toAiRequest(raw) {
  const groundingMode = raw.groundingMode === "with-web-sources" ? "with-web-sources" : "internal-only";
  return {
    provider: typeof raw.provider === "string" ? raw.provider : "gemini-3.8-flash",
    groundingMode,
    action: raw.action,
    question: typeof raw.question === "string" ? raw.question : void 0,
    selectedText: typeof raw.selectedText === "string" ? raw.selectedText : void 0,
    history: Array.isArray(raw.history) ? raw.history : void 0,
    document: raw.document,
    documents: Array.isArray(raw.documents) ? raw.documents : void 0
  };
}
app.post(
  "/api/ai/analyze",
  aiLimiter,
  largeJson,
  validateBody(aiAnalyzeSchema),
  async (req, res) => {
    try {
      const result = await analyzeWithAI(
        toAiRequest(req.body)
      );
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "L\u1ED7i kh\xF4ng x\xE1c \u0111\u1ECBnh khi g\u1ECDi AI.";
      res.status(400).json({ error: message });
    }
  }
);
app.post(
  "/api/ai/analyze-stream",
  aiLimiter,
  largeJson,
  validateBody(aiAnalyzeSchema),
  async (req, res) => {
    const parsed = toAiRequest(req.body);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    let closed = false;
    req.on("close", () => {
      closed = true;
    });
    const sendEvent = (event, data) => {
      if (closed) return;
      res.write(`event: ${event}
data: ${JSON.stringify(data)}

`);
    };
    try {
      const result = await analyzeWithAIStream(parsed, (chunk) => {
        sendEvent("delta", { text: chunk });
      });
      sendEvent("done", result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "L\u1ED7i kh\xF4ng x\xE1c \u0111\u1ECBnh khi g\u1ECDi AI.";
      sendEvent("error", { error: message });
    } finally {
      if (!closed) res.end();
    }
  }
);
app.post(
  "/api/voice/transcribe",
  aiLimiter,
  audioUpload.single("audio"),
  async (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "Ch\u01B0a nh\u1EADn \u0111\u01B0\u1EE3c t\u1EC7p \xE2m thanh." });
      return;
    }
    const originalName = path3.basename(file.originalname || "voice.webm");
    const ext = path3.extname(originalName).toLowerCase() || ".webm";
    try {
      if (!ALLOWED_AUDIO_EXTS.has(ext)) {
        res.status(400).json({
          error: `\u0110\u1ECBnh d\u1EA1ng \xE2m thanh ${ext} ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3.`
        });
        return;
      }
      const buffer = await fs2.readFile(file.path);
      const result = await transcribeAudioBuffer(
        buffer,
        file.mimetype || "audio/webm",
        originalName
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Kh\xF4ng th\u1EC3 x\u1EED l\xFD t\u1EC7p \xE2m thanh.";
      res.status(400).json({ error: msg });
    } finally {
      await fs2.unlink(file.path).catch(() => void 0);
    }
  }
);
app.post(
  "/api/voice/chat",
  aiLimiter,
  validateBody(voiceChatSchema),
  async (req, res) => {
    try {
      const result = await runPersonalModelChat(req.body);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Kh\xF4ng th\u1EC3 ph\u1EA3n h\u1ED3i t\u1EEB model AI.";
      res.status(400).json({ error: msg });
    }
  }
);
if (!process.env.VERCEL) {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`[Home API Server] Running locally at http://127.0.0.1:${PORT}`);
  });
}
var index_default = app;
export {
  index_default as default,
  getLocalCorpusDir
};
