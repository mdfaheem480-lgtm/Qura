import { RelationTone, VerseBlockData, getWordPosList } from '../types/tarkeeb';
import { lookupBuiltinSarf } from '../data/sarfLexicon';
import { packBracketTiers } from './bracketLayout';

const TONE_HEX: Record<RelationTone, string> = {
  emerald: '#10b981',
  teal: '#14b8a6',
  amber: '#f59e0b',
  sky: '#0ea5e9',
  violet: '#a855f7',
  rose: '#f43f5e',
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a self-contained, crisp vector SVG diagram of an analyzed Quranic verse:
 * header, RTL word cards with POS colors/morphemes/tags/roots/translations, curved syntax arrows,
 * and stacked nested phrase/clause brackets.
 */
export function buildVerseDiagramSvg(
  verse: VerseBlockData,
  options: {
    canvasTitle?: string;
    columns?: 2 | 3 | 4;
    isDark: boolean;
  }
): { svg: string; width: number; height: number } {
  const { canvasTitle = 'Tarkeeb Canvas', columns = 3, isDark } = options;

  const palette = isDark
    ? {
        bg: '#0d1317',
        cardBg: '#131b20',
        cardBorder: '#24343e',
        textPrimary: '#eef3f6',
        textMuted: '#889eab',
        divider: '#1e2c34',
        tagBg: '#0e161b',
        tagBorder: '#263842',
        accent: '#2dd4bf',
      }
    : {
        bg: '#f6f8f9',
        cardBg: '#ffffff',
        cardBorder: '#d6dfe4',
        textPrimary: '#11191f',
        textMuted: '#5b6e7c',
        divider: '#e3eaee',
        tagBg: '#f4f7f9',
        tagBorder: '#cfd9df',
        accent: '#0f766e',
      };

  const padX = 40;
  const headerH = verse.translationText ? 114 : 88;
  const cols = Math.min(columns, Math.max(1, verse.words.length));
  const cardW = cols === 4 ? 236 : cols === 2 ? 360 : 284;
  const cardH = 176;
  const gapX = 22;
  const gapY = 66;
  const width = padX * 2 + cols * cardW + (cols - 1) * gapX;

  const rows = Math.ceil(verse.words.length / cols);
  const gridTop = headerH + 24;
  const gridBottom = gridTop + rows * cardH + Math.max(0, rows - 1) * gapY;

  const groups = verse.groups || [];
  const packedTiers = packBracketTiers(
    groups,
    verse.words.map((w) => w.id)
  );
  const totalPackedLanes = packedTiers.reduce((sum, t) => sum + t.laneCount, 0);
  const bracketsSectionH =
    packedTiers.length > 0 ? 78 + packedTiers.length * 16 + totalPackedLanes * 48 : 0;
  const height = gridBottom + 48 + bracketsSectionH + 36;

  // Precompute card rects in RTL order (col 0 on the right, col cols-1 on the left)
  const cardCoords = new Map<
    string,
    { x: number; y: number; w: number; h: number; cx: number; row: number; col: number }
  >();

  verse.words.forEach((word, idx) => {
    const row = Math.floor(idx / cols);
    const rtlCol = idx % cols;
    const visualCol = cols - 1 - rtlCol;
    const x = padX + visualCol * (cardW + gapX);
    const y = gridTop + row * (cardH + gapY);
    cardCoords.set(word.id, { x, y, w: cardW, h: cardH, cx: x + cardW / 2, row, col: visualCol });
  });

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  );

  // Defs for arrowheads
  parts.push('<defs>');
  (Object.keys(TONE_HEX) as RelationTone[]).forEach((tone) => {
    parts.push(
      `<marker id="exp-arrow-${tone}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="${TONE_HEX[tone]}" /></marker>`
    );
  });
  parts.push('</defs>');

  // Canvas background
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${palette.bg}" />`);

  // Header
  parts.push(
    `<text x="${padX}" y="38" fill="${palette.accent}" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="13" font-weight="700">${escapeXml(
      canvasTitle
    )} · ${escapeXml(verse.verseKey)}</text>`
  );
  parts.push(
    `<text x="${width - padX}" y="72" text-anchor="end" direction="rtl" fill="${
      palette.textPrimary
    }" font-family="Amiri Quran, Scheherazade New, serif" font-size="24">${escapeXml(
      verse.fullText
    )}</text>`
  );
  if (verse.translationText) {
    parts.push(
      `<text x="${padX}" y="98" fill="${palette.textMuted}" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="12">${escapeXml(
        verse.translationText.slice(0, 145) + (verse.translationText.length > 145 ? '…' : '')
      )}</text>`
    );
  }
  parts.push(
    `<line x1="${padX}" y1="${headerH}" x2="${width - padX}" y2="${headerH}" stroke="${
      palette.divider
    }" stroke-width="1" />`
  );

  // Word Cards
  verse.words.forEach((word) => {
    const rect = cardCoords.get(word.id);
    if (!rect) return;
    const posList = getWordPosList(word);
    const posStroke =
      posList.length > 1
        ? '#14b8a6'
        : posList[0] === 'ism'
          ? '#10b981'
          : posList[0] === 'fil'
            ? '#f59e0b'
            : posList[0] === 'harf'
              ? '#0ea5e9'
              : palette.cardBorder;
    const posLabel =
      posList.length > 0
        ? posList
            .map((p) => (p === 'ism' ? '✓ اسم' : p === 'fil' ? '✓ فعل' : '✓ حرف'))
            .join(' · ')
        : `Word ${word.position}`;

    // POS micro-header above card
    parts.push(
      `<text x="${rect.x + 8}" y="${rect.y - 8}" fill="${
        posList.length > 0 ? posStroke : palette.textMuted
      }" font-family="Plus Jakarta Sans, Scheherazade New, sans-serif" font-size="12" font-weight="600">${escapeXml(
        posLabel
      )}</text>`
    );

    const sarf = word.sarf || lookupBuiltinSarf(word.text);
    if (sarf?.root) {
      parts.push(
        `<text x="${rect.x + rect.w - 8}" y="${rect.y - 8}" text-anchor="end" fill="${
          palette.textMuted
        }" font-family="Scheherazade New, serif" font-size="12">${escapeXml(
          `جذر: ${sarf.root}`
        )}</text>`
      );
    }

    // Card rect
    parts.push(
      `<rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="12" fill="${palette.cardBg}" stroke="${posStroke}" stroke-width="1.4" />`
    );

    // Main Arabic word (or split morphemes joined with " + ")
    const arabicDisplay =
      word.morphemes && word.morphemes.length > 1
        ? word.morphemes.map((m) => m.text).join('  |  ')
        : word.text;
    parts.push(
      `<text x="${rect.cx}" y="${rect.y + 68}" text-anchor="middle" direction="rtl" fill="${
        palette.textPrimary
      }" font-family="Amiri Quran, Scheherazade New, serif" font-size="30">${escapeXml(
        arabicDisplay
      )}</text>`
    );

    // Role tags summary line
    const tagSummary = word.tags
      .slice(0, 2)
      .map((t) => `${t.arabic} (${t.english.split(' (')[0]})`)
      .join(' · ');
    if (tagSummary) {
      parts.push(
        `<text x="${rect.cx}" y="${rect.y + 112}" text-anchor="middle" fill="${
          palette.accent
        }" font-family="Plus Jakarta Sans, Scheherazade New, sans-serif" font-size="12" font-weight="600">${escapeXml(
          tagSummary.slice(0, 44)
        )}</text>`
      );
    }

    // Card footer divider + translation
    parts.push(
      `<line x1="${rect.x + 1}" y1="${rect.y + rect.h - 36}" x2="${rect.x + rect.w - 1}" y2="${
        rect.y + rect.h - 36
      }" stroke="${palette.divider}" stroke-width="1" />`
    );
    const meaning = word.customTranslation || word.fetchedTranslation || '';
    if (meaning) {
      parts.push(
        `<text x="${rect.cx}" y="${rect.y + rect.h - 14}" text-anchor="middle" fill="${
          palette.textMuted
        }" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="11.5">${escapeXml(
          meaning.slice(0, 38)
        )}</text>`
      );
    }
  });

  // Syntax Arrows
  const rowLaneCounts = new Map<number, number>();
  verse.links.forEach((link, idx) => {
    const f = cardCoords.get(link.fromWordId);
    const t = cardCoords.get(link.toWordId);
    if (!f || !t) return;
    const stroke = TONE_HEX[link.tone] || TONE_HEX.teal;

    let d = '';
    let lx = (f.cx + t.cx) / 2;
    let ly = (f.y + t.y) / 2;

    if (f.row === t.row) {
      const lane = rowLaneCounts.get(f.row) || 0;
      rowLaneCounts.set(f.row, lane + 1);
      const startY = f.y + f.h;
      const endY = t.y + t.h;
      const ctrlY = startY + 28 + lane * 20;
      d = `M ${f.cx} ${startY} C ${f.cx} ${ctrlY}, ${t.cx} ${ctrlY}, ${t.cx} ${endY}`;
      ly = 0.25 * startY + 0.75 * ctrlY;
    } else {
      const fromAbove = f.row < t.row;
      const sy = fromAbove ? f.y + f.h : f.y;
      const ey = fromAbove ? t.y : t.y + t.h;
      const midY = (sy + ey) / 2;
      const sx = f.cx + (idx % 2 === 0 ? -12 : 12);
      const ex = t.cx + (idx % 2 === 0 ? 12 : -12);
      d = `M ${sx} ${sy} C ${sx} ${midY}, ${ex} ${midY}, ${ex} ${ey}`;
      lx = (sx + ex) / 2;
      ly = midY;
    }

    parts.push(
      `<path d="${d}" fill="none" stroke="${palette.bg}" stroke-width="5" stroke-linecap="round" opacity="0.85" />`
    );
    parts.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" marker-end="url(#exp-arrow-${link.tone})" />`
    );

    const lblText = `${link.labelArabic} · ${link.labelEnglish.split(' (')[0]}`;
    const pillW = Math.min(320, Math.max(108, lblText.length * 6.5 + 24));
    parts.push(
      `<rect x="${lx - pillW / 2}" y="${ly - 12}" width="${pillW}" height="24" rx="6" fill="${
        palette.cardBg
      }" stroke="${stroke}" stroke-width="1.1" />`
    );
    parts.push(
      `<text x="${lx}" y="${ly + 4}" text-anchor="middle" fill="${
        palette.textPrimary
      }" font-family="Plus Jakarta Sans, Scheherazade New, sans-serif" font-size="11" font-weight="600">${escapeXml(
        lblText
      )}</text>`
    );
  });

  // Nested Phrase & Clause Brackets Section at bottom (collision-free lanes)
  if (packedTiers.length > 0) {
    const sectionTop = gridBottom + 44;
    const trackW = width - padX * 2;
    const total = verse.words.length;

    parts.push(
      `<line x1="${padX}" y1="${sectionTop}" x2="${width - padX}" y2="${sectionTop}" stroke="${
        palette.divider
      }" stroke-width="1" />`
    );
    parts.push(
      `<text x="${padX}" y="${sectionTop + 24}" fill="${
        palette.textMuted
      }" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="600">Nested Tarkeeb Brackets (${packedTiers.length} levels)</text>`
    );

    // RTL Word Ribbon
    verse.words.forEach((w, i) => {
      const slotW = trackW / total;
      const rightEdge = padX + trackW - i * slotW;
      const cx = rightEdge - slotW / 2;
      parts.push(
        `<text x="${cx}" y="${sectionTop + 54}" text-anchor="middle" direction="rtl" fill="${
          palette.textPrimary
        }" font-family="Amiri Quran, Scheherazade New, serif" font-size="20">${escapeXml(
          w.text
        )}</text>`
      );
    });

    // Bracket tiers
    let cursorY = sectionTop + 68;
    for (const tier of packedTiers) {
      parts.push(
        `<text x="${padX}" y="${cursorY + 11}" fill="${
          palette.textMuted
        }" font-family="Plus Jakarta Sans, sans-serif" font-size="10" font-weight="600">${escapeXml(
          `L${tier.displayLevel} · ${tier.titleEnglish}`
        )}</text>`
      );
      cursorY += 16;

      for (const { group: g, startIdx, endIdx, lane } of tier.items) {
        const slotW = trackW / total;
        const xRight = padX + trackW - startIdx * slotW - 6;
        const xLeft = padX + trackW - (endIdx + 1) * slotW + 6;
        const yTop = cursorY + lane * 48;
        const yBottom = yTop + 12;
        const cx = (xLeft + xRight) / 2;
        const stroke = TONE_HEX[g.tone] || TONE_HEX.teal;

        parts.push(
          `<path d="M ${xLeft} ${yTop} L ${xLeft} ${yBottom} L ${xRight} ${yBottom} L ${xRight} ${yTop}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`
        );
        parts.push(
          `<line x1="${cx}" y1="${yBottom}" x2="${cx}" y2="${yBottom + 6}" stroke="${stroke}" stroke-width="1.6" />`
        );
        parts.push(
          `<text x="${cx}" y="${yBottom + 22}" text-anchor="middle" fill="${stroke}" font-family="Plus Jakarta Sans, Scheherazade New, sans-serif" font-size="12" font-weight="600">${escapeXml(
            `${g.labelArabic} · ${g.labelEnglish}`
          )}</text>`
        );
      }

      cursorY += tier.laneCount * 48;
    }
  }

  parts.push('</svg>');
  return { svg: parts.join(''), width, height };
}

export function downloadVerseSvg(
  verse: VerseBlockData,
  options: { canvasTitle?: string; columns?: 2 | 3 | 4; isDark: boolean }
) {
  const { svg } = buildVerseDiagramSvg(verse, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeKey = verse.verseKey.replace(/[^a-zA-Z0-9]+/g, '-');
  a.href = url;
  a.download = `tarkeeb-${safeKey}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadVersePng(
  verse: VerseBlockData,
  options: { canvasTitle?: string; columns?: 2 | 3 | 4; isDark: boolean }
): Promise<boolean> {
  const { svg, width, height } = buildVerseDiagramSvg(verse, options);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(false);
        return;
      }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          resolve(false);
          return;
        }
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        const safeKey = verse.verseKey.replace(/[^a-zA-Z0-9]+/g, '-');
        a.href = pngUrl;
        a.download = `tarkeeb-${safeKey}.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
        resolve(true);
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}
