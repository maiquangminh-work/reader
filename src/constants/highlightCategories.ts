import type { MarkColor } from '../types/document.ts';

export interface MarkColorMeta {
  id: MarkColor;
  label: string;
  swatch: string;
  frameBg: string;
  frameBorder: string;
  inlineBg: string;
  inlineText: string;
}

export const MARK_COLORS: Record<MarkColor, MarkColorMeta> = {
  yellow: {
    id: 'yellow',
    label: 'Vàng',
    swatch: '#FACC15',
    frameBg: '#FEFCE8',
    frameBorder: '#EAB308',
    inlineBg: '#FEF08A',
    inlineText: '#111827',
  },
  green: {
    id: 'green',
    label: 'Xanh lá',
    swatch: '#22C55E',
    frameBg: '#F0FDF4',
    frameBorder: '#16A34A',
    inlineBg: '#BBF7D0',
    inlineText: '#111827',
  },
  blue: {
    id: 'blue',
    label: 'Xanh dương',
    swatch: '#3B82F6',
    frameBg: '#EFF6FF',
    frameBorder: '#2563EB',
    inlineBg: '#BFDBFE',
    inlineText: '#111827',
  },
  pink: {
    id: 'pink',
    label: 'Hồng',
    swatch: '#EC4899',
    frameBg: '#FDF2F8',
    frameBorder: '#DB2777',
    inlineBg: '#FBCFE8',
    inlineText: '#111827',
  },
};

export const MARK_COLOR_LIST: MarkColorMeta[] = [
  MARK_COLORS.yellow,
  MARK_COLORS.green,
  MARK_COLORS.blue,
  MARK_COLORS.pink,
];
