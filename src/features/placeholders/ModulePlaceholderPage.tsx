import { Activity, Calendar, CheckSquare, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { APP_MODULES, type AppModuleId } from '../../shared/config/appConfig.ts';

interface ModulePlaceholderPageProps {
  moduleId: Extract<AppModuleId, 'tasks' | 'calendar' | 'habits' | 'finance'>;
}

const ROADMAP_ITEMS: Record<
  ModulePlaceholderPageProps['moduleId'],
  string[]
> = {
  tasks: [
    'Danh sách Inbox / Hôm nay / Sắp tới và bảng Kanban theo dự án',
    'Subtask, độ ưu tiên, nhãn, lặp lại định kỳ & Pomodoro Timer',
    'Mục tiêu (OKR / Milestone) kèm cờ Dùng chung / Riêng tư cho 2 người',
    'Cầu nối tạo Task trực tiếp từ đoạn đang đọc trong DocLens',
  ],
  calendar: [
    'Chế độ xem Ngày / Tuần / Tháng / Agenda tối ưu cả PC và điện thoại',
    'Gắn trực tiếp Task vào khung giờ (Time Blocking)',
    'Sự kiện lặp lại, nhắc nhở & tách màu Lịch riêng / Lịch chung 2 người',
    'Hỗ trợ import lịch chuẩn .ics',
  ],
  habits: [
    'Checklist thói quen hằng ngày/tuần kèm chuỗi streak & heatmap',
    'Log nhanh nước uống, giờ ngủ, tập luyện, cân nặng & tâm trạng (1–5)',
    'Đồng bộ tức thì giữa điện thoại và PC',
  ],
  finance: [
    'Tách rõ Ví cá nhân và Quỹ chung của 2 người (tiền tệ VND)',
    'Ghi Thu / Chi / Chuyển khoản, ngân sách tháng & biểu đồ dòng tiền',
    'Chụp/upload hóa đơn tái sử dụng AI Vision OCR tự điền số tiền',
    'Khoản định kỳ, mục tiêu tiết kiệm & tùy chọn che số dư nhanh',
  ],
};

function renderIcon(id: ModulePlaceholderPageProps['moduleId']) {
  switch (id) {
    case 'tasks':
      return <CheckSquare size={24} />;
    case 'calendar':
      return <Calendar size={24} />;
    case 'habits':
      return <Activity size={24} />;
    case 'finance':
      return <Wallet size={24} />;
  }
}

export function ModulePlaceholderPage({
  moduleId,
}: ModulePlaceholderPageProps) {
  const meta = APP_MODULES.find((m) => m.id === moduleId);
  if (!meta) return null;

  const phaseText =
    meta.phase === 'phase-1'
      ? 'Giai đoạn 1'
      : meta.phase === 'phase-2'
        ? 'Giai đoạn 2'
        : 'Giai đoạn 3';

  return (
    <div className="hub-page">
      <div className="placeholder-card">
        <span className="placeholder-icon">{renderIcon(moduleId)}</span>
        <div>
          <span className="home-phase-pill">{phaseText} · Sắp triển khai</span>
        </div>
        <h1>{meta.label}</h1>
        <p>{meta.description}</p>
        <ul className="placeholder-list">
          {ROADMAP_ITEMS[moduleId].map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="settings-actions">
          <Link to="/" className="hub-btn is-primary">
            ← Về Trang chủ
          </Link>
          <Link to="/reader" className="hub-btn">
            Mở DocLens
          </Link>
        </div>
      </div>
    </div>
  );
}
