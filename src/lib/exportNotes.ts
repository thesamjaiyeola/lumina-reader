import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  TextRun,
} from 'docx';
import { saveAs } from 'file-saver';
import { HIGHLIGHT_COLORS, type HighlightRecord } from '../types';

export function formatHighlightsAsText(
  bookTitle: string,
  author: string,
  highlights: HighlightRecord[]
): string {
  const header = [
    bookTitle.toUpperCase(),
    author ? `Author: ${author}` : null,
    `Exported: ${new Date().toLocaleDateString()}`,
    `Total Highlights: ${highlights.length}`,
    '='.repeat(48),
    '',
  ]
    .filter((line) => line !== null)
    .join('\n');

  const body = highlights
    .map((h, idx) => {
      const loc = h.page_or_chapter ? ` [${h.page_or_chapter}]` : '';
      const lines = [`${idx + 1}.${loc}`, `"${h.selected_text.trim()}"`];
      if (h.note && h.note.trim()) {
        lines.push(`Note: ${h.note.trim()}`);
      }
      return lines.join('\n');
    })
    .join('\n\n---\n\n');

  return `${header}${body}`;
}

export async function exportHighlightsToDocx(
  bookTitle: string,
  author: string,
  highlights: HighlightRecord[]
): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      text: bookTitle,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
  ];

  if (author) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Author: ${author}`,
            italics: true,
            color: '475569',
            size: 24,
          }),
        ],
        spacing: { after: 80 },
      })
    );
  }

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Exported on ${new Date().toLocaleDateString()} • ${highlights.length} highlight${
            highlights.length === 1 ? '' : 's'
          }`,
          color: '64748B',
          size: 20,
        }),
      ],
      spacing: { after: 360 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      },
    })
  );

  highlights.forEach((h, index) => {
    const colorHex = HIGHLIGHT_COLORS[h.color]?.hex ?? 'FEF08A';
    const metaLabel = [
      `#${index + 1}`,
      h.page_or_chapter || null,
      new Date(h.created_at).toLocaleDateString(),
    ]
      .filter(Boolean)
      .join('  •  ');

    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: metaLabel,
            bold: true,
            size: 18,
            color: '475569',
          }),
        ],
        spacing: { before: 220, after: 80 },
      })
    );

    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `"${h.selected_text.trim()}"`,
            size: 22,
            color: '0F172A',
          }),
        ],
        shading: {
          type: ShadingType.CLEAR,
          fill: colorHex,
        },
        border: {
          left: { style: BorderStyle.SINGLE, size: 18, color: '64748B' },
        },
        indent: { left: 200, right: 200 },
        spacing: { after: h.note.trim() ? 100 : 220 },
      })
    );

    if (h.note && h.note.trim()) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'Thought / Note: ',
              bold: true,
              size: 21,
              color: '312E81',
            }),
            new TextRun({
              text: h.note.trim(),
              size: 21,
              color: '1E293B',
            }),
          ],
          indent: { left: 200 },
          spacing: { after: 220 },
        })
      );
    }
  });

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = bookTitle.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'highlights';
  saveAs(blob, `${safeName}-highlights.docx`);
}
