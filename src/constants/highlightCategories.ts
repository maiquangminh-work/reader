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
    label: 'Vàng bơ',
    swatch: '#F5C84C',
    frameBg: '#FFFBEB',
    frameBorder: '#E5A924',
    inlineBg: '#FEF08A',
    inlineText: '#311B24',
  },
  green: {
    id: 'green',
    label: 'Xanh bạc hà',
    swatch: '#4ADE80',
    frameBg: '#F0FDF6',
    frameBorder: '#22A861',
    inlineBg: '#BBF7D0',
    inlineText: '#311B24',
  },
  blue: {
    id: 'blue',
    label: 'Xanh dương',
    swatch: '#60A5FA',
    frameBg: '#F0F7FF',
    frameBorder: '#3B82F6',
    inlineBg: '#BFDBFE',
    inlineText: '#311B24',
  },
  pink: {
    id: 'pink',
    label: 'Hồng phấn',
    swatch: '#E879A0',
    frameBg: '#FFF1F6',
    frameBorder: '#D14D79',
    inlineBg: '#FBCFE8',
    inlineText: '#311B24',
  },
};

export const MARK_COLOR_LIST: MarkColorMeta[] = [
  MARK_COLORS.yellow,
  MARK_COLORS.green,
  MARK_COLORS.blue,
  MARK_COLORS.pink,
];
