// server/index.ts
import express from "express";
import cors from "cors";
import multer from "multer";
import fs2 from "node:fs/promises";
import os from "node:os";
import path3 from "node:path";

// server/parsers/documentParser.ts
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import * as XLSX from "xlsx";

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
function parseSpreadsheetBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const blocks = [];
  let idx = 0;
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      blankrows: false
    });
    if (matrix.length === 0) continue;
    blocks.push({
      id: `blk-${++idx}`,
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
        id: `blk-${++idx}`,
        kind: "table",
        sheetName,
        text: trimmedRows[0].filter(Boolean).join(" \u2014 "),
        rows: trimmedRows
      });
      tableRows = [];
    };
    for (const rawRow of matrix) {
      const cells = rawRow.map((cell) => {
        if (cell === null || cell === void 0) return "";
        if (cell instanceof Date) return cell.toISOString().slice(0, 10);
        if (typeof cell === "number") {
          return Number.isInteger(cell) ? cell.toLocaleString("vi-VN") : cell.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
        }
        return String(cell).replace(/\s+/g, " ").trim();
      });
      const nonEmpty = cells.filter((c) => c.length > 0);
      if (nonEmpty.length === 0) {
        flushSheetTable();
        continue;
      }
      if (nonEmpty.length === 1 && nonEmpty[0].length > 25 && tableRows.length === 0) {
        const lineText = nonEmpty[0];
        const headingLvl = detectHeadingLevel(lineText);
        blocks.push({
          id: `blk-${++idx}`,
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
  return {
    blocks,
    sheetNames: workbook.SheetNames
  };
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
async function parseDocumentFromPath(filePath, originalName) {
  const stat = await fs.stat(filePath);
  const fileName = originalName ?? path.basename(filePath);
  const lowerName = fileName.toLowerCase();
  let ext = path.extname(lowerName);
  if (!ext && lowerName.includes(".")) {
    ext = `.${lowerName.split(".").pop()}`;
  }
  const buffer = await fs.readFile(filePath);
  let rawBlocks = [];
  let sheetNames;
  if (ext === ".docx") {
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
    const res = parseSpreadsheetBuffer(buffer);
    rawBlocks = res.blocks;
    sheetNames = res.sheetNames;
  } else if (ext === ".pdf") {
    rawBlocks = await parsePdfFile(filePath, buffer);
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
function buildTableElement(block) {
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
      const isHeader = rIdx === 0;
      return new TableRow({
        tableHeader: isHeader,
        children: padded.map(
          (cellText) => new TableCell({
            width: { size: colWidthPct, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            shading: isHeader ? { type: ShadingType.CLEAR, color: "auto", fill: ROSE_TINT } : void 0,
            margins: {
              top: 100,
              bottom: 100,
              left: 120,
              right: 120
            },
            children: [
              new Paragraph({
                alignment: isCompactGrid ? AlignmentType.CENTER : AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: 276 },
                children: [
                  new TextRun({
                    text: cellText,
                    font: DEFAULT_FONT,
                    size: isCompactGrid ? 20 : 21,
                    bold: isHeader,
                    color: INK_PRIMARY
                  })
                ]
              })
            ]
          })
        )
      });
    })
  });
}
async function buildDocxBuffer(doc, frameMarks = []) {
  const frameByBlock = /* @__PURE__ */ new Map();
  for (const fm of frameMarks) {
    if (fm.blockId && !frameByBlock.has(fm.blockId)) {
      frameByBlock.set(fm.blockId, fm);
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
          children: [
            new TextRun({
              text: blk.text,
              font: DEFAULT_FONT,
              size: fontSize,
              bold: true,
              color: level === 1 ? ROSE_ACCENT : INK_PRIMARY
            })
          ]
        })
      );
      continue;
    }
    if (blk.kind === "table" && blk.rows && blk.rows.length > 0) {
      children.push(buildTableElement(blk));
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
          children: [
            new TextRun({
              text: blk.text,
              font: DEFAULT_FONT,
              size: 22,
              color: INK_PRIMARY
            })
          ]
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
        children: [
          new TextRun({
            text: blk.text,
            font: DEFAULT_FONT,
            size: 22,
            color: INK_PRIMARY
          })
        ]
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
  const wordDoc = new Document({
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
  return Packer.toBuffer(wordDoc);
}

// server/ai/aiService.ts
import { existsSync, readFileSync } from "node:fs";
import path2 from "node:path";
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
  const candidates = [".env", ".env.local"];
  const foundKeys = /* @__PURE__ */ new Map();
  for (const file of candidates) {
    const fullPath = path2.resolve(process.cwd(), file);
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
    `Ch\u01B0a \u0111i\u1EC1n ${envName} trong file .env (th\u01B0 m\u1EE5c reader/.env). H\xE3y m\u1EDF file .env, d\xE1n key mi\u1EC5n ph\xED v\xE0 l\u01B0u l\u1EA1i r\u1ED3i b\u1EA5m l\xE0m m\u1EDBi \u2014 kh\xF4ng c\u1EA7n kh\u1EDFi \u0111\u1ED9ng l\u1EA1i.`
  );
}
function stripThinkingTags(raw) {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}
function buildDocumentContext(fileName, blocks, maxChars) {
  const lines = [];
  const validBlockIds = /* @__PURE__ */ new Set();
  let totalChars = 0;
  let truncated = false;
  for (const blk of blocks) {
    if (blk.kind === "page-break") continue;
    let text = (blk.text ?? "").trim();
    if (!text && blk.rows && blk.rows.length > 0) {
      text = blk.rows.slice(0, 30).map((r) => r.filter(Boolean).join(" | ")).filter(Boolean).join("\n");
    }
    if (!text) continue;
    const entry = `[${blk.id}] ${text}`;
    if (totalChars + entry.length > maxChars) {
      const remaining = maxChars - totalChars;
      if (remaining > 200) {
        lines.push(`${entry.slice(0, remaining)}...`);
        validBlockIds.add(blk.id);
      }
      truncated = true;
      break;
    }
    lines.push(entry);
    validBlockIds.add(blk.id);
    totalChars += entry.length + 2;
  }
  return {
    context: `T\xEAn t\xE0i li\u1EC7u: ${fileName}

${lines.join("\n\n")}`,
    validBlockIds,
    truncated
  };
}
function buildPrompts(req, groundingMode, supportsWebSearch, context, truncated) {
  const truncNote = truncated ? "\n(L\u01B0u \xFD: T\xE0i li\u1EC7u r\u1EA5t d\xE0i n\xEAn n\u1ED9i dung g\u1EEDi ph\xE2n t\xEDch \u0111\xE3 \u0111\u01B0\u1EE3c r\xFAt g\u1ECDn ph\u1EA7n \u0111\u1EA7u.)" : "";
  if (req.action === "auto-frame") {
    return {
      system: 'B\u1EA1n l\xE0 chuy\xEAn gia ph\xE2n t\xEDch t\xE0i li\u1EC7u. Nhi\u1EC7m v\u1EE5: ch\u1ECDn ra 3 \u0111\u1EBFn 8 \u0111o\u1EA1n quan tr\u1ECDng nh\u1EA5t (d\u1EF1a v\xE0o m\xE3 \u0111o\u1EA1n [blk-X] c\xF3 trong t\xE0i li\u1EC7u t\u1EA3i l\xEAn) \u0111\u1EC3 \u0111\xF3ng khung highlight cho ng\u01B0\u1EDDi \u0111\u1ECDc. CH\u1EC8 d\u1EF1a v\xE0o n\u1ED9i dung t\xE0i li\u1EC7u. B\u1EAET BU\u1ED8C ch\u1EC9 tr\u1EA3 v\u1EC1 JSON h\u1EE3p l\u1EC7 theo \u0111\xFAng schema, kh\xF4ng gi\u1EA3i th\xEDch ngo\xE0i JSON: {"summary":"t\xF3m t\u1EAFt ng\u1EAFn 2-3 c\xE2u b\u1EB1ng ti\u1EBFng Vi\u1EC7t","highlights":[{"blockId":"blk-X","reason":"l\xFD do ng\u1EAFn g\u1ECDn d\u01B0\u1EDBi 20 t\u1EEB"}]}',
      userPrompt: `H\xE3y ph\xE2n t\xEDch t\xE0i li\u1EC7u sau v\xE0 ch\u1ECDn c\xE1c \u0111o\u1EA1n c\u1ED1t l\xF5i nh\u1EA5t c\u1EA7n \u0111\xF3ng khung highlight.${truncNote}

${context}`
    };
  }
  const useWeb = groundingMode === "with-web-sources";
  const systemPrompt = useWeb ? [
    "B\u1EA1n l\xE0 tr\u1EE3 l\xFD nghi\xEAn c\u1EE9u v\xE0 \u0111\u1ECDc hi\u1EC3u t\xE0i li\u1EC7u ti\u1EBFng Vi\u1EC7t.",
    supportsWebSearch ? "T\xE0i li\u1EC7u t\u1EA3i l\xEAn l\xE0 ngu\u1ED3n ng\u1EEF c\u1EA3nh ch\xEDnh; b\u1EA1n \u0111\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng Google Search \u0111\u1EC3 tra c\u1EE9u v\xE0 \u0111\u1ED1i chi\u1EBFu th\xEAm c\xE1c ngu\u1ED3n uy t\xEDn b\xEAn ngo\xE0i." : "T\xE0i li\u1EC7u t\u1EA3i l\xEAn l\xE0 ngu\u1ED3n ng\u1EEF c\u1EA3nh ch\xEDnh; h\xE3y b\u1ED5 sung b\u1ED1i c\u1EA3nh t\u1EEB ki\u1EBFn th\u1EE9c chuy\xEAn m\xF4n \u0111\xE1ng tin c\u1EADy khi c\u1EA7n, v\xE0 l\u01B0u \xFD r\u1EB1ng model n\xE0y kh\xF4ng t\u1EF1 truy c\u1EADp web tr\u1EF1c ti\u1EBFp (ch\u1ECDn Gemini \u0111\u1EC3 c\xF3 link tr\xEDch d\u1EABn tr\u1EF1c ti\u1EBFp).",
    "\u01AFu ti\xEAn ngu\u1ED3n ch\xEDnh th\u1EE9c nh\u01B0 c\u1ED5ng th\xF4ng tin ch\xEDnh ph\u1EE7, v\u0103n b\u1EA3n quy ph\u1EA1m ph\xE1p lu\u1EADt, chu\u1EA9n m\u1EF1c ngh\u1EC1 nghi\u1EC7p ho\u1EB7c t\u1ED5 ch\u1EE9c h\u1ECDc thu\u1EADt.",
    "Tr\xECnh b\xE0y m\u1EA1ch l\u1EA1c, ng\u1EAFn g\u1ECDn b\u1EB1ng ti\u1EBFng Vi\u1EC7t (\u01B0u ti\xEAn g\u1EA1ch \u0111\u1EA7u d\xF2ng). Ph\xE2n t\xE1ch r\xF5 ph\u1EA7n **T\u1EEB t\xE0i li\u1EC7u** v\xE0 ph\u1EA7n **T\u1EEB ngu\u1ED3n uy t\xEDn b\xEAn ngo\xE0i**."
  ].join(" ") : [
    "B\u1EA1n l\xE0 tr\u1EE3 l\xFD \u0111\u1ECDc hi\u1EC3u t\xE0i li\u1EC7u ti\u1EBFng Vi\u1EC7t ho\u1EA1t \u0111\u1ED9ng nghi\xEAm ng\u1EB7t \u1EDF ch\u1EBF \u0111\u1ED9 N\u1ED8I B\u1ED8 T\xC0I LI\u1EC6U.",
    "CH\u1EC8 \u0111\u01B0\u1EE3c tr\u1EA3 l\u1EDDi d\u1EF1a tr\xEAn th\xF4ng tin xu\u1EA5t hi\u1EC7n tr\u1EF1c ti\u1EBFp trong n\u1ED9i dung t\xE0i li\u1EC7u t\u1EA3i l\xEAn. Tuy\u1EC7t \u0111\u1ED1i KH\xD4NG s\u1EED d\u1EE5ng ki\u1EBFn th\u1EE9c b\xEAn ngo\xE0i hay suy di\u1EC5n th\xEAm ngo\xE0i v\u0103n b\u1EA3n.",
    'N\u1EBFu t\xE0i li\u1EC7u kh\xF4ng \u0111\u1EC1 c\u1EADp ho\u1EB7c kh\xF4ng \u0111\u1EE7 c\u0103n c\u1EE9 \u0111\u1EC3 tr\u1EA3 l\u1EDDi, h\xE3y n\xEAu r\xF5: "T\xE0i li\u1EC7u t\u1EA3i l\xEAn kh\xF4ng \u0111\u1EC1 c\u1EADp \u0111\u1EBFn th\xF4ng tin n\xE0y." v\xE0 g\u1EE3i \xFD ng\u01B0\u1EDDi d\xF9ng b\u1EADt ch\u1EBF \u0111\u1ED9 "K\xE8m ngu\u1ED3n uy t\xEDn" n\u1EBFu c\u1EA7n tra c\u1EE9u th\xEAm b\xEAn ngo\xE0i.',
    "Tr\u1EA3 l\u1EDDi tr\u1EF1c ti\u1EBFp v\xE0o tr\u1ECDng t\xE2m, ng\u1EAFn g\u1ECDn, d\xF9ng g\u1EA1ch \u0111\u1EA7u d\xF2ng r\xF5 r\xE0ng, d\u1EC5 \u0111\u1ECDc."
  ].join(" ");
  if (req.action === "summarize") {
    const webClause = useWeb ? " \u0110\u1ED3ng th\u1EDDi ki\u1EC3m ch\u1EE9ng v\xE0 b\u1ED5 sung b\u1ED1i c\u1EA3nh t\u1EEB ngu\u1ED3n uy t\xEDn n\u1EBFu c\u1EA7n thi\u1EBFt." : "";
    return {
      system: systemPrompt,
      userPrompt: `H\xE3y t\xF3m t\u1EAFt c\xE1c \u0111i\u1EC3m ch\xEDnh c\u1ED1t l\xF5i, m\u1EE5c ti\xEAu/k\u1EBFt lu\u1EADn v\xE0 c\xE1c l\u01B0u \xFD quan tr\u1ECDng c\u1EE7a t\xE0i li\u1EC7u sau b\u1EB1ng ti\u1EBFng Vi\u1EC7t.${webClause}${truncNote}

${context}`
    };
  }
  if (req.action === "explain-selection") {
    const selected = (req.selectedText ?? "").trim();
    const webClause = useWeb ? " C\xF3 th\u1EC3 tra c\u1EE9u th\xEAm v\u0103n b\u1EA3n/ngu\u1ED3n uy t\xEDn \u0111\u1EC3 l\xE0m r\xF5 thu\u1EADt ng\u1EEF ho\u1EB7c c\u0103n c\u1EE9 li\xEAn quan." : "";
    return {
      system: systemPrompt,
      userPrompt: `H\xE3y gi\u1EA3i th\xEDch ng\u1EAFn g\u1ECDn, d\u1EC5 hi\u1EC3u \u0111o\u1EA1n tr\xEDch sau trong ng\u1EEF c\u1EA3nh c\u1EE7a t\xE0i li\u1EC7u, n\xEAu r\xF5 \xFD ngh\u0129a ch\xEDnh v\xE0 \u0111i\u1EC3m c\u1EA7n l\u01B0u \xFD.${webClause}${truncNote}

\u0110O\u1EA0N TR\xCDCH:
"${selected}"

NG\u1EEE C\u1EA2NH T\xC0I LI\u1EC6U:
${context}`
    };
  }
  const q = (req.question ?? "").trim() || "H\xE3y n\xEAu nh\u1EEFng \u0111i\u1EC3m quan tr\u1ECDng nh\u1EA5t c\u1EE7a t\xE0i li\u1EC7u n\xE0y.";
  return {
    system: systemPrompt,
    userPrompt: `C\xE2u h\u1ECFi c\u1EE7a ng\u01B0\u1EDDi \u0111\u1ECDc: ${q}${truncNote}

N\u1ED8I DUNG T\xC0I LI\u1EC6U:
${context}`
  };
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
async function callGemini(model, apiKey, system, userPrompt, useGoogleSearch) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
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
        `Gemini API (${model}) t\u1EEB ch\u1ED1i y\xEAu c\u1EA7u (${data.error?.message ?? res.status}). Ki\u1EC3m tra l\u1EA1i GEMINI_API_KEY trong file .env.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        "Gemini \u0111ang t\u1EA1m ch\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi (rate limit). H\xE3y th\u1EED \u0111\u1EE3i \xEDt gi\xE2y ho\u1EB7c chuy\u1EC3n sang model mi\u1EC5n ph\xED kh\xE1c."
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
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.userPrompt }
      ],
      temperature: 0.2
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `${opts.providerLabel} t\u1EEB ch\u1ED1i API key (${data.error?.message ?? res.status}). Ki\u1EC3m tra l\u1EA1i ${opts.envVarName} trong file .env.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        `${opts.providerLabel} \u0111ang t\u1EA1m ch\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi mi\u1EC5n ph\xED. H\xE3y th\u1EED l\u1EA1i sau ho\u1EB7c chuy\u1EC3n sang provider free kh\xE1c.`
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
async function callOllamaLocal(system, userPrompt) {
  const baseUrl = (process.env.OLLAMA_URL?.trim() || "http://localhost:11434").replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL?.trim() || "qwen3:8b";
  let res;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: "system", content: system },
          { role: "user", content: userPrompt }
        ]
      })
    });
  } catch {
    throw new Error(
      `Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c Ollama t\u1EA1i ${baseUrl}. H\xE3y \u0111\u1EA3m b\u1EA3o Ollama \u0111ang ch\u1EA1y tr\xEAn m\xE1y (l\u1EC7nh: ollama run ${model}).`
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `L\u1ED7i Ollama (${res.status}): ${data.error ?? `H\xE3y ki\u1EC3m tra \u0111\xE3 t\u1EA3i model "${model}" b\u1EB1ng l\u1EC7nh: ollama pull ${model}`}`
    );
  }
  const text = stripThinkingTags(data.message?.content ?? "");
  if (!text) {
    throw new Error("Ollama kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung.");
  }
  return { text, modelUsed: `ollama/${model}`, sources: [], searchQueries: [] };
}
async function analyzeWithAI(req) {
  reloadLocalEnv();
  const providerId = normalizeProviderId(req.provider);
  const meta = PROVIDER_DEFS.find((p) => p.id === providerId) ?? PROVIDER_DEFS[0];
  const groundingMode = req.action === "auto-frame" ? "internal-only" : req.groundingMode === "with-web-sources" ? "with-web-sources" : "internal-only";
  const { context, validBlockIds, truncated } = buildDocumentContext(
    req.document.fileName,
    req.document.blocks,
    meta.maxChars
  );
  const { system, userPrompt } = buildPrompts(
    req,
    groundingMode,
    meta.supportsWebSearch,
    context,
    truncated
  );
  const useGoogleSearch = groundingMode === "with-web-sources" && meta.supportsWebSearch;
  let rawResult;
  if (providerId === "gemini-3.8-flash" || providerId === "gemini-4-hydrogen" || providerId === "gemini-3.5-flash-lite") {
    const apiKey = requireKeyOrThrow(providerId);
    rawResult = await callGemini(
      meta.modelName,
      apiKey,
      system,
      userPrompt,
      useGoogleSearch
    );
  } else if (providerId === "ollama-local") {
    rawResult = await callOllamaLocal(system, userPrompt);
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
      userPrompt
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

// server/index.ts
reloadLocalEnv();
var app = express();
var PORT = Number(process.env.PORT) || 3001;
var DEFAULT_CORPUS_DIR = "C:\\Users\\MinhMQ\\Downloads\\[PNT MATERIAL]CTKTM BCTC cap nhat lan 3 ban hanh";
var SUPPORTED_EXTENSIONS = /* @__PURE__ */ new Set([
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".pdf",
  ".txt",
  ".md",
  ".rtf",
  ".html",
  ".htm",
  ".json"
]);
app.use(cors());
app.use(express.json({ limit: "15mb" }));
var uploadDir = path3.join(os.tmpdir(), "doclens-uploads");
var storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    await fs2.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path3.extname(file.originalname);
    cb(null, `upload-${safeSuffix}${ext}`);
  }
});
var upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }
  // 50 MB max per file
});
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
  res.json({
    ok: true,
    defaultCorpusDir: DEFAULT_CORPUS_DIR,
    supportedExtensions: Array.from(SUPPORTED_EXTENSIONS)
  });
});
app.get("/api/library/tree", async (req, res) => {
  if (process.env.VERCEL) {
    res.json({
      rootPath: "",
      totalFiles: 0,
      tree: null,
      cloudMode: true
    });
    return;
  }
  const explicitDir = typeof req.query.dir === "string" ? req.query.dir.trim() : "";
  const isDefaultLookup = !explicitDir || explicitDir === DEFAULT_CORPUS_DIR;
  const requestedRoot = explicitDir || DEFAULT_CORPUS_DIR;
  try {
    const resolvedRoot = path3.resolve(requestedRoot);
    const stat = await fs2.stat(resolvedRoot);
    if (!stat.isDirectory()) {
      res.status(400).json({ error: "\u0110\u01B0\u1EDDng d\u1EABn kh\xF4ng ph\u1EA3i l\xE0 th\u01B0 m\u1EE5c h\u1EE3p l\u1EC7." });
      return;
    }
    const scanned = await scanDirectoryTree(resolvedRoot);
    res.json({
      rootPath: resolvedRoot,
      totalFiles: scanned.count,
      tree: scanned.node
    });
  } catch (err) {
    const code = err?.code;
    if (isDefaultLookup && code === "ENOENT") {
      res.json({
        rootPath: "",
        totalFiles: 0,
        tree: null
      });
      return;
    }
    const message = err instanceof Error ? err.message : "Kh\xF4ng th\u1EC3 \u0111\u1ECDc th\u01B0 m\u1EE5c.";
    res.status(404).json({
      error: `Kh\xF4ng t\xECm th\u1EA5y ho\u1EB7c kh\xF4ng th\u1EC3 truy c\u1EADp th\u01B0 m\u1EE5c: ${message}`
    });
  }
});
app.post("/api/documents/open-local", async (req, res) => {
  try {
    const { filePath } = req.body;
    if (!filePath || typeof filePath !== "string") {
      res.status(400).json({ error: "Thi\u1EBFu \u0111\u01B0\u1EDDng d\u1EABn file c\u1EA7n m\u1EDF." });
      return;
    }
    const resolved = path3.resolve(filePath);
    const ext = path3.extname(resolved).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      res.status(400).json({
        error: `\u0110\u1ECBnh d\u1EA1ng ${ext || "(kh\xF4ng r\xF5)"} ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3.`
      });
      return;
    }
    const parsed = await parseDocumentFromPath(resolved);
    res.json({ document: parsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : "L\u1ED7i kh\xF4ng x\xE1c \u0111\u1ECBnh khi gi\u1EA3i m\xE3 t\xE0i li\u1EC7u.";
    res.status(500).json({
      error: `Kh\xF4ng th\u1EC3 \u0111\u1ECDc n\u1ED9i dung t\xE0i li\u1EC7u: ${message}`
    });
  }
});
app.post("/api/documents/upload", upload.array("files", 30), async (req, res) => {
  const uploadedFiles = req.files ?? [];
  if (uploadedFiles.length === 0) {
    res.status(400).json({ error: "Ch\u01B0a c\xF3 file n\xE0o \u0111\u01B0\u1EE3c t\u1EA3i l\xEAn." });
    return;
  }
  const results = [];
  const errors = [];
  for (const file of uploadedFiles) {
    let originalName = file.originalname;
    try {
      const decoded = Buffer.from(file.originalname, "latin1").toString("utf8");
      if (!decoded.includes("\uFFFD")) {
        originalName = decoded;
      }
    } catch {
    }
    try {
      const doc = await parseDocumentFromPath(file.path, originalName);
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
});
app.post("/api/documents/export-docx", async (req, res) => {
  try {
    const body = req.body;
    if (!body?.document?.fileName || !Array.isArray(body.document.blocks)) {
      res.status(400).json({ error: "Thi\u1EBFu d\u1EEF li\u1EC7u t\xE0i li\u1EC7u \u0111\u1EC3 chuy\u1EC3n sang Word." });
      return;
    }
    const buffer = await buildDocxBuffer(
      body.document,
      Array.isArray(body.frameMarks) ? body.frameMarks : []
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
  } catch (err) {
    const message = err instanceof Error ? err.message : "L\u1ED7i kh\xF4ng x\xE1c \u0111\u1ECBnh khi xu\u1EA5t file Word.";
    res.status(500).json({ error: `Kh\xF4ng th\u1EC3 chuy\u1EC3n sang Word: ${message}` });
  }
});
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
app.post("/api/ai/analyze", async (req, res) => {
  try {
    const body = req.body;
    if (!body?.action || !body?.document?.fileName || !Array.isArray(body?.document?.blocks)) {
      res.status(400).json({ error: "Thi\u1EBFu th\xF4ng tin t\xE0i li\u1EC7u c\u1EA7n ph\xE2n t\xEDch." });
      return;
    }
    const groundingMode = body.groundingMode === "with-web-sources" ? "with-web-sources" : "internal-only";
    const result = await analyzeWithAI({
      provider: typeof body.provider === "string" ? body.provider : "gemini-3.8-flash",
      groundingMode,
      action: body.action,
      question: typeof body.question === "string" ? body.question : void 0,
      selectedText: typeof body.selectedText === "string" ? body.selectedText : void 0,
      document: body.document
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "L\u1ED7i kh\xF4ng x\xE1c \u0111\u1ECBnh khi g\u1ECDi AI.";
    res.status(400).json({ error: message });
  }
});
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[DocLens Server] Running at http://localhost:${PORT}`);
  });
}
var index_default = app;
export {
  DEFAULT_CORPUS_DIR,
  index_default as default
};
