export type AppModuleId =
  | 'home'
  | 'tasks'
  | 'calendar'
  | 'habits'
  | 'reader'
  | 'finance'
  | 'settings';

export type VisibilityMode = 'shared' | 'private';

export interface AppModuleMeta {
  id: AppModuleId;
  label: string;
  shortLabel: string;
  path: string;
  description: string;
  group: 'main' | 'modules' | 'system';
  phase: 'ready' | 'phase-1' | 'phase-2' | 'phase-3';
  mobilePrimary?: boolean;
  alwaysEnabled?: boolean;
}

export const APP_CONFIG = {
  appName: 'Home',
  appSubtitle: 'Không gian cá nhân · 2 người',
  currency: 'VND',
  currencySymbol: '₫',
  timezone: 'Asia/Ho_Chi_Minh',
  locale: 'vi-VN',
  defaultVisibility: 'shared' as VisibilityMode,
} as const;

export const APP_MODULES: AppModuleMeta[] = [
  {
    id: 'home',
    label: 'Trang chủ',
    shortLabel: 'Home',
    path: '/',
    description: 'Tổng quan hôm nay, lối tắt và trạng thái bảo mật',
    group: 'main',
    phase: 'ready',
    mobilePrimary: true,
    alwaysEnabled: true,
  },
  {
    id: 'tasks',
    label: 'Công việc & Mục tiêu',
    shortLabel: 'Việc',
    path: '/tasks',
    description: 'Danh sách Hôm nay/Sắp tới/Inbox, chia sẻ 2 người & Pomodoro',
    group: 'modules',
    phase: 'ready',
    mobilePrimary: true,
  },
  {
    id: 'calendar',
    label: 'Lịch & Kế hoạch',
    shortLabel: 'Lịch',
    path: '/calendar',
    description: 'Lịch ngày/tuần/tháng, Time Blocking & lịch chung 2 người',
    group: 'modules',
    phase: 'ready',
    mobilePrimary: true,
  },
  {
    id: 'habits',
    label: 'Thói quen & Sức khỏe',
    shortLabel: 'Thói quen',
    path: '/habits',
    description: 'Chuỗi thói quen, heatmap, nước, giấc ngủ & tâm trạng',
    group: 'modules',
    phase: 'ready',
  },
  {
    id: 'reader',
    label: 'DocLens',
    shortLabel: 'Đọc',
    path: '/reader',
    description: 'Đọc đa định dạng, highlight, AI Vision OCR & xuất Word',
    group: 'modules',
    phase: 'ready',
  },
  {
    id: 'finance',
    label: 'Tài chính cá nhân',
    shortLabel: 'Tài chính',
    path: '/finance',
    description: 'Ví riêng & quỹ chung, thu–chi, ngân sách & quét hóa đơn',
    group: 'modules',
    phase: 'phase-3',
    mobilePrimary: true,
  },
  {
    id: 'settings',
    label: 'Cài đặt & Bảo mật',
    shortLabel: 'Cài đặt',
    path: '/settings',
    description: 'Giao diện, chia sẻ, MFA, phiên đăng nhập & sao lưu',
    group: 'system',
    phase: 'ready',
    alwaysEnabled: true,
  },
];
