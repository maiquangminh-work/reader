import { reloadLocalEnv } from './aiService.ts';

const VISION_MODEL = 'gemini-3.8-flash';
const MAX_VISION_BYTES = 18 * 1024 * 1024; // 18 MB inline payload limit

export function isGeminiVisionAvailable(): boolean {
  reloadLocalEnv();
  return Boolean((process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim());
}

export async function extractWithGeminiVision(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string> {
  reloadLocalEnv();
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'Cần có GEMINI_API_KEY (trong file .env hoặc Environment Variables) để đọc ảnh chụp / PDF scan bằng AI Vision.'
    );
  }

  if (buffer.length > MAX_VISION_BYTES) {
    throw new Error(
      `File "${fileName}" vượt quá 18 MB nên không thể gửi trực tiếp qua AI Vision OCR.`
    );
  }

  const prompt = [
    'Bạn là hệ thống OCR và chuẩn hóa tài liệu tiếng Việt sang Markdown/Word có độ chính xác cao.',
    'Hãy trích xuất TOÀN BỘ nội dung trong tài liệu/ảnh đính kèm theo đúng thứ tự đọc, tuân thủ nghiêm ngặt:',
    '1. Giữ chính xác tuyệt đối dấu tiếng Việt, số thứ tự, mã đề, tiêu đề lớn (#, ##, ###) và gạch đầu dòng (- ).',
    '2. Mọi bảng biểu (như bảng đáp án Câu 1..10, bảng số liệu, biểu mẫu) BẮT BUỘC trình bày bằng bảng Markdown chuẩn dùng dấu | (ví dụ: | Câu 1 | Câu 2 | ... và dòng phân cách | --- | --- |).',
    '3. Mọi công thức Toán, Vật lý, Hóa học phải viết bằng ký tự Unicode dễ đọc trực tiếp trong Word (ví dụ: H₂SO₄, Fe₂O₃, x² + 2x - 3 = 0, →, ⇌, ≥, ≤, ±, √, Δ, α, β, °C), KHÔNG viết cú pháp LaTeX thô có dấu \\ hoặc $$.',
    '4. Nếu tài liệu có nhiều trang, chèn một dòng riêng "Trang 2", "Trang 3"... giữa các trang.',
    '5. KHÔNG thêm lời chào, lời giải thích hay nhận xét — chỉ trả về nội dung đã trích xuất.',
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${VISION_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: buffer.toString('base64'),
              },
            },
          ],
        },
      ],
      generationConfig: { temperature: 0.1 },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(
      `Gemini Vision OCR lỗi (${res.status}): ${data.error?.message ?? 'Không rõ nguyên nhân'}`
    );
  }

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim() ?? '';

  if (!text) {
    throw new Error('Gemini Vision không trích xuất được văn bản từ file này.');
  }

  // Strip wrapping markdown code fence if the model added one
  const fenced = text.match(/^```(?:markdown|md)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : text;
}
