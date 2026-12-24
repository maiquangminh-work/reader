export type AppModuleId =
  | 'home'
  | 'tasks'
  | 'calendar'
  | 'habits'
  | 'reader'
  | 'ailab'
  | 'finance'
  | 'settings';

export type VisibilityMode = 'shared' | 'private';

export const PROFILE_LABELS: Record<VisibilityMode, string> = {
  shared: 'Sophie',
  private: 'Lawrence',
};

export function getProfileName(v: VisibilityMode): string {
  return PROFILE_LABELS[v];
}

export function getProfileThemeKey(v: VisibilityMode): 'sophie' | 'lawrence' {
  return v === 'private' ? 'lawrence' : 'sophie';
}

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
  appName: 'Amore',
  appSubtitle: 'Sophie & Lawrence',
  currency: 'VND',
  currencySymbol: '₫',
  timezone: 'Asia/Ho_Chi_Minh',
  locale: 'vi-VN',
  defaultVisibility: 'shared' as VisibilityMode,
} as const;

export const APP_MODULES: AppModuleMeta[] = [
  {
    id: 'home',
    label: 'Hôm nay',
    shortLabel: 'Hôm nay',
    path: '/',
    description: 'Tổng quan hôm nay, lối tắt và trạng thái bảo mật',
    group: 'main',
    phase: 'ready',
    mobilePrimary: true,
    alwaysEnabled: true,
  },
  {
    id: 'tasks',
    label: 'Công việc',
    shortLabel: 'Việc',
    path: '/tasks',
    description: 'Danh sách việc và Pomodoro',
    group: 'modules',
    phase: 'ready',
    mobilePrimary: true,
  },
  {
    id: 'calendar',
    label: 'Lịch',
    shortLabel: 'Lịch',
    path: '/calendar',
    description: 'Ngày, tuần, tháng và xếp giờ',
    group: 'modules',
    phase: 'ready',
    mobilePrimary: true,
  },
  {
    id: 'habits',
    label: 'Thói quen',
    shortLabel: 'Thói quen',
    path: '/habits',
    description: 'Check-in hằng ngày và sức khỏe',
    group: 'modules',
    phase: 'ready',
  },
  {
    id: 'reader',
    label: 'DocLens',
    shortLabel: 'Đọc',
    path: '/reader',
    description: 'Đọc tài liệu, highlight và xuất Word',
    group: 'modules',
    phase: 'ready',
  },
  {
    id: 'ailab',
    label: 'AI Lab',
    shortLabel: 'AI Lab',
    path: '/ai-lab',
    description: 'Model riêng và dữ liệu giọng nói',
    group: 'modules',
    phase: 'ready',
    mobilePrimary: true,
  },
  {
    id: 'finance',
    label: 'Tài chính',
    shortLabel: 'Tài chính',
    path: '/finance',
    description: 'Tạm dừng',
    group: 'modules',
    phase: 'phase-3',
  },
  {
    id: 'settings',
    label: 'Cài đặt',
    shortLabel: 'Cài đặt',
    path: '/settings',
    description: 'Giao diện, chia sẻ và sao lưu',
    group: 'system',
    phase: 'ready',
    alwaysEnabled: true,
  },
];
