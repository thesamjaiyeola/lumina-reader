import ePub from 'epubjs';
import * as pdfjsLib from 'pdfjs-dist';
import type { BookFormat } from '../types';

export interface ExtractedBookMetadata {
  title: string;
  author: string;
  coverUrl: string | null;
}

async function blobUrlToCompressedDataUrl(blobUrl: string, maxWidth = 240): Promise<string | null> {
  try {
    const res = await fetch(blobUrl);
    const blob = await res.blob();
    const img = await createImageBitmap(blob);
    const scale = Math.min(1, maxWidth / img.width);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    img.close();
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

export async function extractBookMetadata(
  buffer: ArrayBuffer,
  format: BookFormat,
  fallbackTitle: string
): Promise<ExtractedBookMetadata> {
  if (format === 'epub') {
    let epubBook: ReturnType<typeof ePub> | null = null;
    try {
      epubBook = ePub(buffer.slice(0));
      const meta = await epubBook.loaded.metadata;
      const title = meta?.title?.trim() || fallbackTitle;
      const author = meta?.creator?.trim() || '';

      let coverUrl: string | null = null;
      const rawCoverUrl = await epubBook.coverUrl();
      if (rawCoverUrl) {
        coverUrl = await blobUrlToCompressedDataUrl(rawCoverUrl);
      }
      return { title, author, coverUrl };
    } catch {
      return { title: fallbackTitle, author: '', coverUrl: null };
    } finally {
      try {
        epubBook?.destroy();
      } catch {
        // ignore
      }
    }
  }

  // PDF metadata & page 1 thumbnail
  let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
    let title = fallbackTitle;
    let author = '';

    try {
      const meta = await pdfDoc.getMetadata();
      const info = meta?.info as Record<string, unknown> | undefined;
      if (info?.Title && typeof info.Title === 'string' && info.Title.trim()) {
        title = info.Title.trim();
      }
      if (info?.Author && typeof info.Author === 'string' && info.Author.trim()) {
        author = info.Author.trim();
      }
    } catch {
      // ignore metadata errors
    }

    let coverUrl: string | null = null;
    try {
      const page = await pdfDoc.getPage(1);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 240 / baseViewport.width);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
        coverUrl = canvas.toDataURL('image/jpeg', 0.72);
      }
    } catch {
      // ignore thumbnail errors
    }

    return { title, author, coverUrl };
  } catch {
    return { title: fallbackTitle, author: '', coverUrl: null };
  } finally {
    try {
      await pdfDoc?.destroy();
    } catch {
      // ignore
    }
  }
}
