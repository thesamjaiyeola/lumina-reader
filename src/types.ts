export type BookFormat = 'pdf' | 'epub';

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';

export type ReaderTheme = 'light' | 'sepia' | 'dark';

export interface BookRecord {
  id: string;
  user_id: string;
  fingerprint: string;
  title: string;
  author: string;
  format: BookFormat;
  drive_file_id: string | null;
  cover_url?: string | null;
  file_size: number;
  last_location: string | null;
  progress: number;
  created_at: string;
  updated_at: string;
}

export interface PdfHighlightRect {
  left: number; // percentage 0..100
  top: number; // percentage 0..100
  width: number; // percentage 0..100
  height: number; // percentage 0..100
}

export interface PdfHighlightLocation {
  page: number;
  rects: PdfHighlightRect[];
}

export interface HighlightRecord {
  id: string;
  user_id: string;
  book_id: string;
  book_fingerprint: string;
  selected_text: string;
  note: string;
  color: HighlightColor;
  tags?: string[];
  location: string; // EPUB CFI string or JSON-encoded PdfHighlightLocation
  page_or_chapter: string;
  created_at: string;
  updated_at: string;
}

export interface BookmarkRecord {
  id: string;
  user_id: string;
  book_id: string;
  location: string;
  label: string;
  created_at: string;
}

export const PRESET_TAGS = ['quote', 'idea', 'action', 'important'] as const;

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { label: string; bg: string; border: string; hex: string; epubFill: string }
> = {
  yellow: {
    label: 'Yellow',
    bg: 'bg-amber-300/45',
    border: 'border-amber-400',
    hex: 'FEF08A',
    epubFill: 'rgba(253, 224, 71, 0.42)',
  },
  green: {
    label: 'Green',
    bg: 'bg-emerald-300/40',
    border: 'border-emerald-400',
    hex: 'A7F3D0',
    epubFill: 'rgba(110, 231, 183, 0.42)',
  },
  blue: {
    label: 'Blue',
    bg: 'bg-sky-300/40',
    border: 'border-sky-400',
    hex: 'BAE6FD',
    epubFill: 'rgba(125, 211, 252, 0.42)',
  },
  pink: {
    label: 'Pink',
    bg: 'bg-rose-300/40',
    border: 'border-rose-400',
    hex: 'FECDD3',
    epubFill: 'rgba(253, 164, 175, 0.42)',
  },
};
