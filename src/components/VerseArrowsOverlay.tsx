import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeftRight, Pencil, Trash2 } from 'lucide-react';
import { RelationTone, SyntaxLink } from '../types/tarkeeb';

interface VerseArrowsOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  cardRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  links: SyntaxLink[];
  hoveredLinkId: string | null;
  layoutKey: string;
  className?: string;
  onRequiredBottomChange?: React.Dispatch<React.SetStateAction<number>>;
  onHoverLink: (linkId: string | null) => void;
  onEditLink: (link: SyntaxLink) => void;
  onFlipLink: (linkId: string) => void;
  onDeleteLink: (linkId: string) => void;
}

interface ComputedArrow {
  link: SyntaxLink;
  path: string;
  labelX: number;
  labelY: number;
  stroke: string;
  badgeClass: string;
}

const TONE_STYLES: Record<RelationTone, { stroke: string; badge: string }> = {
  emerald: {
    stroke: '#10b981',
    badge:
      'border-emerald-600/50 bg-[#ffffff]/95 text-emerald-800 dark:border-emerald-400/50 dark:bg-[#0e1a18]/95 dark:text-emerald-300',
  },
  teal: {
    stroke: '#14b8a6',
    badge:
      'border-teal-600/50 bg-[#ffffff]/95 text-teal-800 dark:border-teal-400/50 dark:bg-[#0d1c1e]/95 dark:text-teal-300',
  },
  amber: {
    stroke: '#f59e0b',
    badge:
      'border-amber-600/50 bg-[#ffffff]/95 text-amber-800 dark:border-amber-400/50 dark:bg-[#1e180d]/95 dark:text-amber-300',
  },
  sky: {
    stroke: '#0ea5e9',
    badge:
      'border-sky-600/50 bg-[#ffffff]/95 text-sky-800 dark:border-sky-400/50 dark:bg-[#0d1922]/95 dark:text-sky-300',
  },
  violet: {
    stroke: '#a855f7',
    badge:
      'border-purple-600/50 bg-[#ffffff]/95 text-purple-800 dark:border-purple-400/50 dark:bg-[#1a1222]/95 dark:text-purple-300',
  },
  rose: {
    stroke: '#f43f5e',
    badge:
      'border-rose-600/50 bg-[#ffffff]/95 text-rose-800 dark:border-rose-400/50 dark:bg-[#221116]/95 dark:text-rose-300',
  },
};

export function VerseArrowsOverlay({
  containerRef,
  cardRefs,
  links,
  hoveredLinkId,
  layoutKey,
  className = '',
  onRequiredBottomChange,
  onHoverLink,
  onEditLink,
  onFlipLink,
  onDeleteLink,
}: VerseArrowsOverlayProps) {
  const [arrows, setArrows] = useState<ComputedArrow[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const [activePopoverLinkId, setActivePopoverLinkId] = useState<string | null>(null);

  const recompute = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    const unscaledW = container.offsetWidth || container.scrollWidth || cRect.width;
    const unscaledH = container.offsetHeight || container.scrollHeight || cRect.height;
    const scaleX = unscaledW > 0 && cRect.width > 0 ? cRect.width / unscaledW : 1;
    const scaleY = unscaledH > 0 && cRect.height > 0 ? cRect.height / unscaledH : 1;
    setSvgSize({ width: unscaledW, height: unscaledH });

    if (links.length === 0) {
      setArrows([]);
      onRequiredBottomChange?.(8);
      return;
    }

    // Snapshot all card rects once (normalized into unscaled container coordinates for exact SVG alignment at any zoom)
    const containerW = unscaledW;
    const cardRects: { left: number; right: number; top: number; bottom: number; cx: number }[] = [];
    let maxCardBottomAll = 0;
    cardRefs.current.forEach((el) => {
      const r = el.getBoundingClientRect();
      const bottom = (r.bottom - cRect.top) / scaleY;
      if (bottom > maxCardBottomAll) maxCardBottomAll = bottom;
      cardRects.push({
        left: (r.left - cRect.left) / scaleX,
        right: (r.right - cRect.left) / scaleX,
        top: (r.top - cRect.top) / scaleY,
        bottom,
        cx: ((r.left + r.right) / 2 - cRect.left) / scaleX,
      });
    });

    // Sort shorter spans first so tight local arcs hug the cards and wide clause arcs sweep underneath
    const indexed = links
      .map((link, idx) => {
        const fromEl = cardRefs.current.get(link.fromWordId);
        const toEl = cardRefs.current.get(link.toWordId);
        if (!fromEl || !toEl) return null;
        const fRect = fromEl.getBoundingClientRect();
        const tRect = toEl.getBoundingClientRect();
        const fCx = ((fRect.left + fRect.right) / 2 - cRect.left) / scaleX;
        const tCx = ((tRect.left + tRect.right) / 2 - cRect.left) / scaleX;
        return {
          link,
          idx,
          fCx,
          tCx,
          fTop: (fRect.top - cRect.top) / scaleY,
          fBottom: (fRect.bottom - cRect.top) / scaleY,
          tTop: (tRect.top - cRect.top) / scaleY,
          tBottom: (tRect.bottom - cRect.top) / scaleY,
          span: Math.abs(tCx - fCx),
          minX: Math.min(fCx, tCx),
          maxX: Math.max(fCx, tCx),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.span - b.span);

    // Interval lane packing so non-overlapping horizontal arcs share lane 0 cleanly
    const laneIntervals: { minX: number; maxX: number }[][] = [];
    const computed: ComputedArrow[] = [];
    let maxArcLabelBottom = maxCardBottomAll;
    const bottomStep = 34;

    indexed.forEach((item) => {
      const { link, fCx, tCx, fTop, fBottom, tBottom, minX, maxX, span } = item;
      const style = TONE_STYLES[link.tone] || TONE_STYLES.teal;

      // Always single horizontal row: clean sweeping bottom-to-bottom arc
      let lane = 0;
      while (lane < laneIntervals.length) {
        const overlaps = laneIntervals[lane].some(
          (iv) => minX < iv.maxX - 16 && maxX > iv.minX + 16
        );
        if (!overlaps) break;
        lane++;
      }
      if (!laneIntervals[lane]) laneIntervals[lane] = [];
      laneIntervals[lane].push({ minX, maxX });

      // Ensure arc sweeps safely underneath any taller card between start and end
      let maxBottomInSpan = Math.max(fBottom, tBottom);
      for (const cr of cardRects) {
        if (
          Math.abs(cr.top - fTop) <= 36 &&
          cr.cx >= minX - 2 &&
          cr.cx <= maxX + 2 &&
          cr.bottom > maxBottomInSpan
        ) {
          maxBottomInSpan = cr.bottom;
        }
      }

      const startX = fCx;
      const startY = fBottom - 2;
      const endX = tCx;
      const endY = tBottom - 2;
      const arcDrop = 34 + lane * bottomStep + Math.min(24, span * 0.03);
      const ctrlY = maxBottomInSpan + arcDrop;

      const path = `M ${startX} ${startY} C ${startX} ${ctrlY}, ${endX} ${ctrlY}, ${endX} ${endY}`;
      const labelX = Math.max(54, Math.min(containerW - 54, (startX + endX) / 2));
      const labelY = 0.25 * ((startY + endY) / 2) + 0.75 * ctrlY;

      if (labelY + 28 > maxArcLabelBottom) {
        maxArcLabelBottom = labelY + 28;
      }

      computed.push({
        link,
        path,
        labelX,
        labelY,
        stroke: style.stroke,
        badgeClass: style.badge,
      });
    });

    setArrows(computed);

    if (onRequiredBottomChange && maxCardBottomAll > 0) {
      const hasBottomArc = maxArcLabelBottom > maxCardBottomAll;
      const neededBottom = hasBottomArc
        ? Math.max(64, Math.ceil(maxArcLabelBottom - maxCardBottomAll + 16))
        : 24;
      onRequiredBottomChange((prev: number) =>
        Math.abs(prev - neededBottom) > 2 ? neededBottom : prev
      );
    }
  }, [containerRef, cardRefs, links, onRequiredBottomChange]);

  useLayoutEffect(() => {
    recompute();
    const raf = requestAnimationFrame(recompute);
    return () => cancelAnimationFrame(raf);
  }, [recompute, layoutKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      recompute();
    });
    ro.observe(container);
    window.addEventListener('resize', recompute);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, [containerRef, recompute]);

  useEffect(() => {
    if (!activePopoverLinkId) return;
    const close = () => setActivePopoverLinkId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [activePopoverLinkId]);

  if (arrows.length === 0) return null;

  return (
    <div dir="ltr" className={`pointer-events-none absolute inset-0 z-20 overflow-visible ${className}`}>
      <svg
        width={svgSize.width}
        height={svgSize.height}
        className="block overflow-visible"
        aria-hidden="true"
      >
        <defs>
          {(Object.keys(TONE_STYLES) as RelationTone[]).map((tone) => (
            <marker
              key={tone}
              id={`arrowhead-${tone}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={TONE_STYLES[tone].stroke} />
            </marker>
          ))}
        </defs>

        {arrows.map(({ link, path, stroke }) => {
          const isHovered = hoveredLinkId === link.id;
          const isOtherHovered = hoveredLinkId !== null && !isHovered;
          return (
            <g key={link.id} className="transition-opacity duration-150" opacity={isOtherHovered ? 0.22 : 1}>
              {/* Subtle halo behind path for legibility */}
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                className="text-[#f6f8f9] dark:text-[#0d1317]"
                strokeWidth={isHovered ? 6 : 4.5}
                strokeLinecap="round"
                opacity={0.75}
              />
              <path
                d={path}
                fill="none"
                stroke={stroke}
                strokeWidth={isHovered ? 2.6 : 1.9}
                strokeLinecap="round"
                markerEnd={`url(#arrowhead-${link.tone})`}
              />
            </g>
          );
        })}
      </svg>

      {/* Interactive Midpoint Labels */}
      {arrows.map(({ link, labelX, labelY, badgeClass }) => {
        const isHovered = hoveredLinkId === link.id;
        const isOtherHovered = hoveredLinkId !== null && !isHovered;
        const isMenuOpen = activePopoverLinkId === link.id;

        return (
          <div
            key={`label-${link.id}`}
            style={{ left: `${labelX}px`, top: `${labelY}px` }}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150 ${
              isOtherHovered ? 'opacity-25' : 'opacity-100'
            } ${isMenuOpen ? 'z-40' : 'z-20'}`}
            onMouseEnter={() => onHoverLink(link.id)}
            onMouseLeave={() => onHoverLink(null)}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePopoverLinkId((cur) => (cur === link.id ? null : link.id))}
              title={`${link.labelArabic} · ${link.labelEnglish} (click to edit)`}
              className={`flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium shadow-sm transition-transform hover:scale-105 cursor-pointer whitespace-nowrap ${badgeClass}`}
            >
              <span className="font-arabic-ui text-[13px] leading-none">{link.labelArabic}</span>
              <span className="opacity-80">· {link.labelEnglish.split(' (')[0]}</span>
            </button>

            {isMenuOpen && (
              <div className="absolute top-full left-1/2 mt-1.5 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-[#cfd9df] bg-[#ffffff] p-1 shadow-lg dark:border-[#2a3b45] dark:bg-[#131d23]">
                <button
                  type="button"
                  onClick={() => {
                    setActivePopoverLinkId(null);
                    onEditLink(link);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#1f303b] hover:bg-[#edf2f4] dark:text-[#dce6ec] dark:hover:bg-[#1e2c35] whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePopoverLinkId(null);
                    onFlipLink(link.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#1f303b] hover:bg-[#edf2f4] dark:text-[#dce6ec] dark:hover:bg-[#1e2c35] whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePopoverLinkId(null);
                    onDeleteLink(link.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
