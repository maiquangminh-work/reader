import { fileTypeFromFile } from 'file-type';

const BLOCKED_MIMES = new Set([
  'application/x-msdownload',
  'application/x-dosexec',
  'application/x-elf',
  'application/x-mach-binary',
  'application/x-sh',
  'application/x-shellscript',
  'text/html',
  'image/svg+xml',
  'application/javascript',
  'text/javascript',
]);

const EXPECTED_MIMES_BY_EXT: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed',
  ],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-zip-compressed',
  ],
  '.doc': ['application/x-cfb', 'application/msword'],
  '.xls': ['application/x-cfb', 'application/vnd.ms-excel'],
};

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.rtf', '.json']);

export async function validateUploadedFileMagicBytes(
  filePath: string,
  ext: string
): Promise<void> {
  const normalizedExt = ext.toLowerCase();
  const detected = await fileTypeFromFile(filePath);

  if (detected && BLOCKED_MIMES.has(detected.mime)) {
    throw new Error(`Loại tệp không được phép vì lý do bảo mật (${detected.mime}).`);
  }

  const expected = EXPECTED_MIMES_BY_EXT[normalizedExt];
  if (expected) {
    if (!detected) {
      throw new Error(
        `Nội dung tệp không khớp với định dạng ${normalizedExt}. Vui lòng kiểm tra lại file.`
      );
    }
    if (!expected.includes(detected.mime)) {
      throw new Error(
        `Chữ ký nhị phân (${detected.mime}) không khớp với phần mở rộng ${normalizedExt}.`
      );
    }
    return;
  }

  if (TEXT_EXTENSIONS.has(normalizedExt)) {
    if (detected) {
      throw new Error(
        `Tệp văn bản ${normalizedExt} lại chứa dữ liệu nhị phân không hợp lệ (${detected.mime}).`
      );
    }
    return;
  }

  throw new Error(`Định dạng ${normalizedExt || '(không rõ)'} chưa được hỗ trợ.`);
}
