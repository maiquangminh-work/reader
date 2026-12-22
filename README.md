# Hồ Sơ Đọc Sâu (DocLens Reader)

Ứng dụng web chuyên dụng để **import, đọc xuyên suốt và tự động highlight các điểm chính** cho tài liệu văn bản đa định dạng, tích hợp trực tiếp với thư mục hồ sơ `[PNT MATERIAL] CTKTM BCTC cập nhật lần 3 ban hành`.

## Tính năng nổi bật

1. **Đọc đa định dạng trực tiếp (Không cần mở từng phần mềm riêng lẻ)**:
   - Word cổ điển (`.doc` nhị phân OLE2) & Word hiện đại (`.docx`)
   - Bảng tính Excel (`.xls`, `.xlsx`, `.csv`) hỗ trợ chuyển đổi theo từng Sheet
   - Tài liệu `.pdf`, `.md`, `.txt`, `.rtf`, `.html`, `.json`
2. **Tự động phát hiện & Highlight 5 tầng nhận thức**:
   - **Điểm chính & Trọng tâm** (Mục tiêu, kết luận, tổng hợp)
   - **Rủi ro & Lưu ý trọng yếu** (Gian lận, sai sót trọng yếu, ngoại lệ, bên liên quan)
   - **Thủ tục & Bước thực hiện** (Kiểm tra chi tiết, đối chiếu, xác nhận, thử nghiệm kiểm soát)
   - **Căn cứ & Chuẩn mực** (Chuẩn mực kiểm toán VSA, thông tư, tỷ lệ định lượng)
   - **Câu hỏi đào sâu & Ghi chú cá nhân**
3. **Công cụ đọc sâu & nghiên cứu (Deep-Dive)**:
   - Tự động dựng **Mục lục phân cấp** kèm số lượng điểm chính ở từng phần.
   - Chế độ **Lọc chỉ đọc Điểm chính** hoặc lọc theo từng nhóm màu.
   - **Bôi đen bất kỳ đoạn văn nào** để tô màu Highlight và lưu chú thích cá nhân (lưu bền vững trên trình duyệt).
   - Thẻ **Đào sâu**: Gợi ý câu hỏi phản biện chuyên môn và tự động gom các đoạn liên quan cùng chủ đề trong tài liệu.
   - Thẻ **Thuật ngữ**: Tự động nhận diện, đếm tần suất và giải nghĩa các thuật ngữ viết tắt (CTKTM, BCTC, VSA, KSNB, CSDL, RoMM...).
   - **Xuất tóm tắt Markdown (`.md`)** gồm toàn bộ điểm chính + highlight cá nhân + thuật ngữ.

## Cách khởi chạy

```bash
npm run dev
```

- Giao diện đọc Web: `http://localhost:5173`
- API giải mã tài liệu: `http://localhost:3001`
