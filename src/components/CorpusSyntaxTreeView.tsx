import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  GitBranch,
  ImageDown,
  Loader2,
  Maximize2,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CorpusVerseAnalysis } from '../services/corpusMorphology';
import {
  SyntaxLoadStatus,
  SyntaxTreeGraph,
  TreeDependencyEdge,
  TreePhraseNode,
  TreeSegmentNode,
  TreeWordGroup,
  getVerseSyntaxTrees,
} from '../services/corpusSyntaxTree';
import { PartOfSpeech, RelationTone, VerseBlockData } from '../types/tarkeeb';

interface CorpusSyntaxTreeViewProps {
  verse: VerseBlockData;
  surahNumber: number;
  ayahNumber: number;
  corpusAnalysis: CorpusVerseAnalysis | null;
  onApplyTreeToCanvas: (verseId: string, graphs: SyntaxTreeGraph[]) => void;
}

const LOAD_LABELS: Record<SyntaxLoadStatus, string> = {
  'checking-cache': 'Checking offline Quranic Treebank cache…',
  downloading: 'Downloading Quranic Arabic Corpus Treebank (~1.9 MB · saved offline)…',
  'loading-noorbayan': 'Loading NoorBayan Extended Quranic Treebank (offline)…',
  indexing: 'Indexing authentic dependency graphs…',
  ready: 'Ready',
};

const POS_COLORS: Record<
  PartOfSpeech,
  { dot: string; textLight: string; textDark: string }
> = {
  fil: {
    dot: '#2dd4bf',
    textLight: '#0f766e',
    textDark: '#5eead4',
  },
  ism: {
    dot: '#34d399',
    textLight: '#047857',
    textDark: '#6ee7b7',
  },
  harf: {
    dot: '#38bdf8',
    textLight: '#0369a1',
    textDark: '#7dd3fc',
  },
};

const TONE_HEX: Record<
  RelationTone,
  { stroke: string; bgLight: string; bgDark: string; textLight: string; textDark: string }
> = {
  emerald: {
    stroke: '#34d399',
    bgLight: '#ecfdf5',
    bgDark: '#0f231e',
    textLight: '#047857',
    textDark: '#6ee7b7',
  },
  teal: {
    stroke: '#2dd4bf',
    bgLight: '#f0fdfa',
    bgDark: '#0f2223',
    textLight: '#0f766e',
    textDark: '#5eead4',
  },
  sky: {
    stroke: '#60a5fa',
    bgLight: '#eff6ff',
    bgDark: '#101f33',
    textLight: '#1d4ed8',
    textDark: '#93c5fd',
  },
  amber: {
    stroke: '#fbbf24',
    bgLight: '#fffbeb',
    bgDark: '#261e0c',
    textLight: '#b45309',
    textDark: '#fcd34d',
  },
  violet: {
    stroke: '#c084fc',
    bgLight: '#faf5ff',
    bgDark: '#211530',
    textLight: '#7e22ce',
    textDark: '#d8b4fe',
  },
  rose: {
    stroke: '#fb7185',
    bgLight: '#fff1f2',
    bgDark: '#2a151b',
    textLight: '#be123c',
    textDark: '#fda4af',
  },
};

function getSegColor(seg: TreeSegmentNode, isDark: boolean): { dot: string; label: string } {
  if (seg.isElided) {
    return { dot: isDark ? '#94a3b8' : '#64748b', label: isDark ? '#cbd5e1' : '#475569' };
  }
  if (seg.isReference) {
    return { dot: '#818cf8', label: isDark ? '#a5b4fc' : '#4338ca' };
  }
  const tag = seg.posShortTag.toUpperCase();
  if (tag === 'P') {
    return { dot: '#fb7185', label: isDark ? '#fda4af' : '#be123c' };
  }
  if (tag === 'ACC' || tag === 'EMPH' || tag === 'CERT') {
    return { dot: '#4ade80', label: isDark ? '#86efac' : '#15803d' };
  }
  if (tag === 'PN' || tag === 'PRON') {
    return { dot: '#60a5fa', label: isDark ? '#93c5fd' : '#1d4ed8' };
  }
  if (tag === 'ADJ' || tag === 'REL' || tag === 'DEM') {
    return { dot: '#c084fc', label: isDark ? '#d8b4fe' : '#7e22ce' };
  }
  if (tag === 'COND' || tag === 'CONJ' || tag === 'REM' || tag === 'SUB' || tag === 'NEG') {
    return { dot: '#38bdf8', label: isDark ? '#7dd3fc' : '#0369a1' };
  }
  const base = POS_COLORS[seg.pos];
  return { dot: base.dot, label: isDark ? base.textDark : base.textLight };
}

function getWordArabicColor(group: TreeWordGroup, isDark: boolean): string {
  if (group.kind === 'elided') return isDark ? '#cbd5e1' : '#475569';
  if (group.kind === 'reference') return isDark ? '#a5b4fc' : '#4338ca';
  const primarySeg =
    group.segments.find((s) => s.pos === 'fil') ||
    group.segments.find((s) => s.pos === 'ism' && s.posShortTag !== 'PRON') ||
    group.segments[group.segments.length - 1];
  if (!primarySeg) return isDark ? '#f1f5f9' : '#11191f';
  return getSegColor(primarySeg, isDark).label;
}

class HeightMap {
  private readonly spans: { x1: number; x2: number; height: number }[] = [];

  addSpan(x1: number, x2: number, height: number) {
    this.spans.push({ x1: Math.min(x1, x2), x2: Math.max(x1, x2), height });
  }

  get height(): number {
    return this.spans.reduce((max, s) => Math.max(max, s.height), 0);
  }

  getHeight(x1: number, x2: number): number {
    const left = Math.min(x1, x2) + 4;
    const right = Math.max(x1, x2) - 4;
    let max = 0;
    for (const s of this.spans) {
      if (left <= s.x2 && right >= s.x1 && s.height > max) {
        max = s.height;
      }
    }
    return max;
  }
}

interface ComputedCorpusLayout {
  width: number;
  height: number;
  segmentNodeY: number;
  wordBoxes: {
    group: TreeWordGroup;
    x: number;
    w: number;
    centerX: number;
  }[];
  segmentCoords: Map<number, { x: number; y: number }>;
  phraseLayouts: {
    phrase: TreePhraseNode;
    x1: number;
    x2: number;
    lineY: number;
    cx: number;
    anchorY: number;
    labelY: number;
    pillW: number;
  }[];
  arcLayouts: {
    edge: TreeDependencyEdge;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    rx: number;
    ry: number;
    apexX: number;
    apexY: number;
    arrowRight: boolean;
    labelX: number;
    labelY: number;
    pillW: number;
    pillH: number;
  }[];
}

function estimateLabelWidth(text: string, isArabic: boolean): number {
  const clean = text.trim();
  const perChar = isArabic ? 6.4 : 5.3;
  return Math.max(28, clean.length * perChar);
}

/**
 * Clean Quranics.app / corpus.quran.com Top-Down Dependency Graph Layout:
 * - Frameless Arabic words flowing Right-to-Left across the top
 * - Arabic POS labels (`حرف عطف`, `حرف شرط`, `فعل`, `ضمير`, `حرف نصب`, `اسم علم`, `صفة`…) directly underneath each morpheme
 * - Colored anchor dots underneath each POS label
 * - Smooth downward elliptical arcs with directional arrowheads & compact pill badges ON the apex
 * - Flat horizontal bracket bars (`جار ومجرور`, `جملة فعلية`) with center dot where outer edges hook directly onto the dot
 */
function computeCorpusLayout(
  graph: SyntaxTreeGraph,
  showEnglish: boolean
): ComputedCorpusLayout {
  const SIDE_PAD = 34;
  const WORD_GAP = 14;
  const WORD_Y = 46;
  const POS_LABEL_Y = 76;
  const SEGMENT_NODE_Y = 94;

  // 1. Measure word column widths snugly so entire sentences fit comfortably on screen
  const groupWidths = graph.wordGroups.map((wg) => {
    const segTotalW = wg.segments.reduce((sum, seg) => {
      const arW = estimateLabelWidth(seg.roleArabic, true) + 14;
      const enW = showEnglish ? estimateLabelWidth(seg.roleEnglish, false) + 10 : 0;
      return sum + Math.max(46, arW, enW);
    }, 0);
    const wordW = Math.max(54, wg.fullText.length * 10.5 + 18);
    return Math.max(segTotalW, wordW);
  });

  const totalGroupsW =
    groupWidths.reduce((s, w) => s + w, 0) +
    Math.max(0, groupWidths.length - 1) * WORD_GAP;
  const width = Math.max(360, totalGroupsW + SIDE_PAD * 2);

  // 2. Position word groups RIGHT-TO-LEFT
  const startRightEdge = (width + totalGroupsW) / 2;
  let cursorRight = startRightEdge;

  const wordBoxes: ComputedCorpusLayout['wordBoxes'] = [];
  const nodePositions = new Map<number, { x: number; y: number }>();
  const segmentCoords = new Map<number, { x: number; y: number }>();

  graph.wordGroups.forEach((wg, idx) => {
    const w = groupWidths[idx];
    const x = cursorRight - w;
    const centerX = x + w / 2;
    wordBoxes.push({ group: wg, x, w, centerX });

    // Distribute morpheme segments right-to-left proportionally inside the word column
    const segWeights = wg.segments.map((seg) => {
      const arW = estimateLabelWidth(seg.roleArabic, true) + 14;
      const enW = showEnglish ? estimateLabelWidth(seg.roleEnglish, false) + 10 : 0;
      return Math.max(46, arW, enW);
    });
    const totalWeight = segWeights.reduce((a, b) => a + b, 0) || 1;
    let segCursorRight = x + w;
    wg.segments.forEach((seg, sIdx) => {
      const segSlotW = (segWeights[sIdx] / totalWeight) * w;
      const segX = segCursorRight - segSlotW / 2;
      nodePositions.set(seg.nodeNum, { x: segX, y: SEGMENT_NODE_Y });
      segmentCoords.set(seg.nodeNum, { x: segX, y: SEGMENT_NODE_Y });
      segCursorRight -= segSlotW;
    });

    cursorRight = x - WORD_GAP;
  });

  const heightMap = new HeightMap();
  heightMap.addSpan(0, width, SEGMENT_NODE_Y + 6);

  const phraseByNode = new Map<number, TreePhraseNode>(
    graph.phrases.map((p) => [p.nodeNum, p])
  );
  const phraseLayouts: ComputedCorpusLayout['phraseLayouts'] = [];

  const layoutPhrase = (nodeNum: number): { x: number; y: number } | null => {
    const existing = nodePositions.get(nodeNum);
    if (existing) return existing;

    const phrase = phraseByNode.get(nodeNum);
    if (!phrase) return null;

    const xs: number[] = [];
    for (let n = phrase.startNode; n <= phrase.endNode; n++) {
      const pos = nodePositions.get(n);
      if (pos) xs.push(pos.x);
    }
    if (xs.length === 0) return null;

    const x1 = Math.min(...xs) - 10;
    const x2 = Math.max(...xs) + 10;
    const cx = (x1 + x2) / 2;
    const lineY = heightMap.getHeight(x1, x2) + 16;
    const anchorY = lineY; // Outer arcs attach right onto the center dot ON the bracket bar!
    const labelY = lineY + 15;
    const labelText = showEnglish
      ? `${phrase.labelArabic} · ${phrase.code}`
      : phrase.labelArabic;
    const pillW = Math.max(52, estimateLabelWidth(labelText, true) + 14);

    nodePositions.set(nodeNum, { x: cx, y: anchorY });
    phraseLayouts.push({
      phrase,
      x1,
      x2,
      lineY,
      cx,
      anchorY,
      labelY,
      pillW,
    });
    heightMap.addSpan(Math.min(x1, cx - pillW / 2 - 2), Math.max(x2, cx + pillW / 2 + 2), labelY + 10);
    return { x: cx, y: anchorY };
  };

  // Edge ordering:
  // - Official Leeds: preserve exact `syntax.txt` order (matches corpus.quran.com exactly)
  // - NoorBayan: process (1) segment-to-segment arcs by span asc, (2) PP-origin arcs, (3) VS-origin clause arcs
  const orderedEdges =
    graph.source === 'official-treebank'
      ? graph.edges
      : [...graph.edges].sort((a, b) => {
          const phraseRank = (edge: TreeDependencyEdge) => {
            const p = phraseByNode.get(edge.dependentNode);
            if (!p) return 0;
            return p.code === 'PP' ? 1 : 2 + p.depth;
          };
          const ra = phraseRank(a);
          const rb = phraseRank(b);
          if (ra !== rb) return ra - rb;
          const ax1 = nodePositions.get(a.dependentNode)?.x ?? 0;
          const ax2 = nodePositions.get(a.headNode)?.x ?? 0;
          const bx1 = nodePositions.get(b.dependentNode)?.x ?? 0;
          const bx2 = nodePositions.get(b.headNode)?.x ?? 0;
          return Math.abs(ax2 - ax1) - Math.abs(bx2 - bx1);
        });

  const arcLayouts: ComputedCorpusLayout['arcLayouts'] = [];

  for (const edge of orderedEdges) {
    const start = nodePositions.get(edge.dependentNode) ?? layoutPhrase(edge.dependentNode);
    const end = nodePositions.get(edge.headNode) ?? layoutPhrase(edge.headNode);
    if (!start || !end || Math.abs(start.x - end.x) < 1) continue;

    const arrowRight = start.x < end.x;
    const leftPt = arrowRight ? start : end;
    const rightPt = arrowRight ? end : start;

    const x1 = leftPt.x;
    const y1 = leftPt.y;
    const x2 = rightPt.x;
    const y2 = rightPt.y;

    const boxWidth = x2 - x1;
    const topY = Math.min(y1, y2);
    const deltaY = Math.abs(y2 - y1);

    const maxY = heightMap.getHeight(x1, x2);
    const minDrop = Math.max(deltaY + 26, 30);
    let boxHeight = minDrop;
    while (topY + boxHeight < maxY + 18) {
      boxHeight += 24;
    }

    const ry = boxHeight;
    const sinTheta = Math.min(0.98, deltaY / ry);
    const theta = Math.asin(sinTheta);
    const rx = boxWidth / (1 + Math.cos(theta));

    const apexY = topY + boxHeight;
    const apexX = y2 > y1 ? x1 + rx : x2 - rx;

    const arW = estimateLabelWidth(edge.labelArabic, true);
    const enW = showEnglish ? estimateLabelWidth(edge.labelEnglish, false) : 0;
    const pillW = Math.max(36, Math.min(136, Math.max(arW, enW) + 14));
    const pillH = showEnglish ? 26 : 17;

    // Compact Quranics.app style: label pill sits cleanly right ON the apex of the curve!
    const labelX = apexX;
    const labelY = apexY;

    arcLayouts.push({
      edge,
      x1,
      y1,
      x2,
      y2,
      rx,
      ry,
      apexX,
      apexY,
      arrowRight,
      labelX,
      labelY,
      pillW,
      pillH,
    });

    heightMap.addSpan(
      Math.min(x1, labelX - pillW / 2 - 4),
      Math.max(x2, labelX + pillW / 2 + 4),
      labelY + pillH / 2 + 8
    );
  }

  for (const p of graph.phrases) {
    if (!nodePositions.has(p.nodeNum)) {
      layoutPhrase(p.nodeNum);
    }
  }

  const height = Math.max(190, Math.ceil(heightMap.height + 16));

  // Keep reference constant names used in JSX consistent
  void WORD_Y;
  void POS_LABEL_Y;

  return {
    width,
    height,
    segmentNodeY: SEGMENT_NODE_Y,
    wordBoxes,
    segmentCoords,
    phraseLayouts,
    arcLayouts,
  };
}

interface SingleGraphCanvasProps {
  graph: SyntaxTreeGraph;
  showEnglish: boolean;
  isDark: boolean;
  zoom: number;
  fitToScreen?: boolean;
  wordTranslationByPos: Map<number, string>;
  svgRefExternal?: React.RefObject<SVGSVGElement | null>;
}

function SingleGraphCanvas({
  graph,
  showEnglish,
  isDark,
  zoom,
  fitToScreen = true,
  wordTranslationByPos,
  svgRefExternal,
}: SingleGraphCanvasProps) {
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [hoveredNodeNum, setHoveredNodeNum] = useState<number | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const layout = useMemo(
    () => computeCorpusLayout(graph, showEnglish),
    [graph, showEnglish]
  );

  // Start scrolled to the rightmost edge (beginning of Arabic sentence) when graph overflows horizontally
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      if (el.scrollWidth > el.clientWidth) {
        el.scrollLeft = el.scrollWidth - el.clientWidth;
      }
    });
  }, [layout, zoom]);

  const focusedEdgeId = hoveredEdgeId || selectedEdgeId;
  const focusedEdge = useMemo(
    () => graph.edges.find((e) => e.id === focusedEdgeId) || null,
    [graph.edges, focusedEdgeId]
  );

  const connectedEdgeIdsForNode = useMemo(() => {
    if (!hoveredNodeNum) return null;
    const set = new Set<string>();
    for (const e of graph.edges) {
      if (e.dependentNode === hoveredNodeNum || e.headNode === hoveredNodeNum) {
        set.add(e.id);
      }
    }
    return set;
  }, [hoveredNodeNum, graph.edges]);

  const nodeLookup = useMemo(() => {
    const map = new Map<number, string>();
    for (const seg of graph.segmentNodes) {
      map.set(seg.nodeNum, seg.isElided ? `(${seg.text})` : seg.text);
    }
    for (const ph of graph.phrases) {
      map.set(ph.nodeNum, `${ph.labelArabic} (${ph.code})`);
    }
    return map;
  }, [graph]);

  return (
    <div>
      <div
        ref={scrollRef}
        className={`rounded-xl border border-[#e1e8ec] bg-[#fafcfd] dark:border-[#1c2932] dark:bg-[#0b1115] ${
          fitToScreen ? 'overflow-hidden' : 'overflow-x-auto'
        }`}
      >
        <div
          className="mx-auto flex justify-center px-1 py-1.5 sm:px-2 sm:py-2.5"
          style={
            fitToScreen
              ? undefined
              : {
                  width: `${Math.max(120, Math.round(layout.width * zoom))}px`,
                  minWidth: `${Math.max(120, Math.round(layout.width * zoom))}px`,
                }
          }
        >
          <svg
            ref={svgRefExternal}
            width={fitToScreen ? '100%' : Math.max(120, Math.round(layout.width * zoom))}
            height={fitToScreen ? undefined : Math.max(80, Math.round(layout.height * zoom))}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            preserveAspectRatio="xMidYMid meet"
            className={fitToScreen ? 'block h-auto w-full max-w-full select-none' : 'block select-none'}
          >
            {/* 1. CLEAN FRAMELESS ARABIC WORDS AT TOP (RTL) */}
            {layout.wordBoxes.map(({ group, centerX }) => {
              const isElided = group.kind === 'elided';
              const isRef = group.kind === 'reference';
              const gloss =
                group.kind === 'token' && group.wordPosition
                  ? wordTranslationByPos.get(group.wordPosition)
                  : undefined;
              const wordColor = getWordArabicColor(group, isDark);
              const displayArabic = isRef ? `[${group.fullText}]` : group.fullText;

              return (
                <g key={`wg-${group.index}`}>
                  {gloss && showEnglish && (
                    <text
                      x={centerX}
                      y={16}
                      textAnchor="middle"
                      fontSize={9}
                      fontFamily="'Plus Jakarta Sans', sans-serif"
                      fill={isDark ? '#6f8795' : '#647886'}
                    >
                      {gloss.length > 13 ? `${gloss.slice(0, 12)}…` : gloss}
                    </text>
                  )}
                  <text
                    x={centerX}
                    y={46}
                    textAnchor="middle"
                    direction="rtl"
                    fontSize={isElided ? 18 : 24}
                    fontFamily="'Amiri Quran', 'Scheherazade New', serif"
                    fill={wordColor}
                  >
                    {displayArabic}
                  </text>
                </g>
              );
            })}

            {/* 2. ARABIC MORPHEME POS LABELS & ANCHOR DOTS */}
            {graph.segmentNodes.map((seg) => {
              const coord = layout.segmentCoords.get(seg.nodeNum);
              if (!coord) return null;
              const col = getSegColor(seg, isDark);
              const isHighlighted =
                hoveredNodeNum === seg.nodeNum ||
                focusedEdge?.dependentNode === seg.nodeNum ||
                focusedEdge?.headNode === seg.nodeNum;

              return (
                <g
                  key={`seg-${seg.nodeNum}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredNodeNum(seg.nodeNum)}
                  onMouseLeave={() => setHoveredNodeNum(null)}
                >
                  <text
                    x={coord.x}
                    y={showEnglish ? 68 : 74}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={600}
                    fontFamily="'Scheherazade New', 'Amiri Quran', 'Plus Jakarta Sans', sans-serif"
                    fill={col.label}
                  >
                    {seg.roleArabic}
                  </text>

                  {showEnglish && (
                    <text
                      x={coord.x}
                      y={81}
                      textAnchor="middle"
                      fontSize={8}
                      fontFamily="'IBM Plex Mono', monospace"
                      fill={isDark ? '#7f95a3' : '#647886'}
                    >
                      {seg.posShortTag}
                    </text>
                  )}

                  {isHighlighted && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={7.5}
                      fill={col.dot}
                      opacity={0.28}
                    />
                  )}
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={isHighlighted ? 4.4 : 3.4}
                    fill={col.dot}
                  />
                </g>
              );
            })}

            {/* 3. DOWNWARD ELLIPTICAL DEPENDENCY ARCS */}
            {layout.arcLayouts.map((arc) => {
              const pal = TONE_HEX[arc.edge.tone] || TONE_HEX.teal;
              const isSelected = selectedEdgeId === arc.edge.id;
              const isHovered = hoveredEdgeId === arc.edge.id;
              const isNodeMatch = connectedEdgeIdsForNode?.has(arc.edge.id) ?? false;
              const isActive = isSelected || isHovered || isNodeMatch;
              const hasAnyFocus = Boolean(focusedEdgeId || hoveredNodeNum);
              const opacity = hasAnyFocus ? (isActive ? 1 : 0.16) : 0.92;

              const pathD = `M ${arc.x1.toFixed(1)} ${arc.y1.toFixed(1)} A ${arc.rx.toFixed(1)} ${arc.ry.toFixed(1)} 0 0 0 ${arc.x2.toFixed(1)} ${arc.y2.toFixed(1)}`;
              // Small crisp arrowhead just below the head node dot pointing straight UP into the head!
              const headX = arc.arrowRight ? arc.x2 : arc.x1;
              const headY = arc.arrowRight ? arc.y2 : arc.y1;
              const arrowPoly = `${headX},${headY + 4} ${headX - 3.6},${headY + 11} ${headX + 3.6},${headY + 11}`;

              return (
                <g
                  key={arc.edge.id}
                  opacity={opacity}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredEdgeId(arc.edge.id)}
                  onMouseLeave={() => setHoveredEdgeId(null)}
                  onClick={() =>
                    setSelectedEdgeId((cur) => (cur === arc.edge.id ? null : arc.edge.id))
                  }
                >
                  <path d={pathD} fill="none" stroke="transparent" strokeWidth={12} />
                  <path
                    d={pathD}
                    fill="none"
                    stroke={pal.stroke}
                    strokeWidth={isActive ? 2.1 : 1.35}
                  />
                  {/* Directional arrowhead into head node */}
                  <polygon points={arrowPoly} fill={pal.stroke} />
                </g>
              );
            })}

            {/* 4. CRISP HORIZONTAL PHRASE BRACKETS (`جار ومجرور`, `جملة فعلية`, `جملة اسمية`) */}
            {layout.phraseLayouts.map(({ phrase, x1, x2, lineY, cx, anchorY, labelY, pillW }) => {
              const pal = TONE_HEX[phrase.tone] || TONE_HEX.emerald;
              const isHighlighted =
                hoveredNodeNum === phrase.nodeNum ||
                focusedEdge?.dependentNode === phrase.nodeNum ||
                focusedEdge?.headNode === phrase.nodeNum;
              const isDimmed =
                Boolean(focusedEdge || hoveredNodeNum) &&
                !isHighlighted &&
                !graph.edges.some(
                  (e) =>
                    (e.dependentNode === phrase.nodeNum || e.headNode === phrase.nodeNum) &&
                    (e.id === focusedEdgeId || connectedEdgeIdsForNode?.has(e.id))
                );
              const labelText = showEnglish
                ? `${phrase.labelArabic} · ${phrase.code}`
                : phrase.labelArabic;

              return (
                <g
                  key={`phrase-${phrase.nodeNum}`}
                  opacity={isDimmed ? 0.22 : 1}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredNodeNum(phrase.nodeNum)}
                  onMouseLeave={() => setHoveredNodeNum(null)}
                >
                  <line
                    x1={x1}
                    y1={lineY}
                    x2={x2}
                    y2={lineY}
                    stroke={pal.stroke}
                    strokeWidth={isHighlighted ? 2.1 : 1.4}
                    strokeLinecap="round"
                  />
                  <line x1={x1} y1={lineY} x2={x1} y2={lineY - 4} stroke={pal.stroke} strokeWidth={1.3} />
                  <line x1={x2} y1={lineY} x2={x2} y2={lineY - 4} stroke={pal.stroke} strokeWidth={1.3} />
                  {/* Center dot where outer edges (`متعلق`, `خبر أن`, `جواب الشرط`) hook right in! */}
                  <circle cx={cx} cy={anchorY} r={isHighlighted ? 4.4 : 3.4} fill={pal.stroke} />
                  {/* Compact label right underneath the center dot */}
                  <rect
                    x={cx - pillW / 2}
                    y={labelY - 8.5}
                    width={pillW}
                    height={16}
                    rx={4}
                    fill={isDark ? '#0b1115' : '#fafcfd'}
                  />
                  <text
                    x={cx}
                    y={labelY + 3}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fontFamily="'Scheherazade New', 'Amiri Quran', 'Plus Jakarta Sans', sans-serif"
                    fill={isDark ? pal.textDark : pal.textLight}
                  >
                    {labelText}
                  </text>
                </g>
              );
            })}

            {/* 5. ARC APEX LABEL PILLS (rendered on top of curves so every label is 100% crisp & readable) */}
            {layout.arcLayouts.map((arc) => {
              const pal = TONE_HEX[arc.edge.tone] || TONE_HEX.teal;
              const isSelected = selectedEdgeId === arc.edge.id;
              const isHovered = hoveredEdgeId === arc.edge.id;
              const isNodeMatch = connectedEdgeIdsForNode?.has(arc.edge.id) ?? false;
              const isActive = isSelected || isHovered || isNodeMatch;
              const hasAnyFocus = Boolean(focusedEdgeId || hoveredNodeNum);
              const opacity = hasAnyFocus ? (isActive ? 1 : 0.16) : 1;

              return (
                <g
                  key={`lbl-${arc.edge.id}`}
                  opacity={opacity}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredEdgeId(arc.edge.id)}
                  onMouseLeave={() => setHoveredEdgeId(null)}
                  onClick={() =>
                    setSelectedEdgeId((cur) => (cur === arc.edge.id ? null : arc.edge.id))
                  }
                >
                  <rect
                    x={arc.labelX - arc.pillW / 2}
                    y={arc.labelY - arc.pillH / 2}
                    width={arc.pillW}
                    height={arc.pillH}
                    rx={arc.pillH / 2}
                    fill={isDark ? pal.bgDark : pal.bgLight}
                    stroke={pal.stroke}
                    strokeWidth={isActive ? 1.6 : 0.9}
                  />
                  <text
                    x={arc.labelX}
                    y={showEnglish ? arc.labelY - 1.5 : arc.labelY + 3.5}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fontFamily="'Scheherazade New', 'Amiri Quran', 'Plus Jakarta Sans', sans-serif"
                    fill={isDark ? pal.textDark : pal.textLight}
                  >
                    {arc.edge.labelArabic}
                  </text>
                  {showEnglish && (
                    <text
                      x={arc.labelX}
                      y={arc.labelY + 9}
                      textAnchor="middle"
                      fontSize={7.8}
                      fontWeight={500}
                      fontFamily="'Plus Jakarta Sans', sans-serif"
                      fill={isDark ? '#9fb3c0' : '#4a5f6d'}
                    >
                      {arc.edge.labelEnglish.length > 18
                        ? `${arc.edge.labelEnglish.slice(0, 17)}…`
                        : arc.edge.labelEnglish}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Tap / hover relation readout */}
      {focusedEdge && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-teal-500/25 bg-teal-500/5 px-3 py-1.5 text-xs">
          <span className="font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
            {focusedEdge.labelArabic} · {focusedEdge.labelEnglish}
          </span>
          <span className="text-[#5e7280] dark:text-[#98acb9]">
            <strong className="font-quran text-sm text-[#11191f] dark:text-[#eef3f6]">
              {nodeLookup.get(focusedEdge.dependentNode) || `n${focusedEdge.dependentNode}`}
            </strong>{' '}
            →{' '}
            <strong className="font-quran text-sm text-[#11191f] dark:text-[#eef3f6]">
              {nodeLookup.get(focusedEdge.headNode) || `n${focusedEdge.headNode}`}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
}

export function CorpusSyntaxTreeView({
  verse,
  surahNumber,
  ayahNumber,
  corpusAnalysis,
  onApplyTreeToCanvas,
}: CorpusSyntaxTreeViewProps) {
  const [loadStatus, setLoadStatus] = useState<SyntaxLoadStatus>('checking-cache');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [graphs, setGraphs] = useState<SyntaxTreeGraph[]>([]);
  const [showEnglish, setShowEnglish] = useState(false);
  const [fitToScreen, setFitToScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [inlineZoom, setInlineZoom] = useState(1);
  const [fullscreenGraph, setFullscreenGraph] = useState<SyntaxTreeGraph | null>(null);
  const [fullscreenZoom, setFullscreenZoom] = useState(1);
  const [fullscreenFit, setFullscreenFit] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  const svgRefs = useRef<Map<string, React.RefObject<SVGSVGElement | null>>>(new Map());
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const verseFallbackWords = useMemo(() => {
    const map = new Map<number, string>();
    verse.words.forEach((w, idx) => {
      map.set(w.position, w.text);
      if (!map.has(idx + 1)) map.set(idx + 1, w.text);
    });
    return map;
  }, [verse.words]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getVerseSyntaxTrees(
      surahNumber,
      ayahNumber,
      corpusAnalysis,
      (st) => {
        if (!cancelled) setLoadStatus(st);
      },
      verseFallbackWords
    )
      .then((res) => {
        if (!cancelled) {
          setGraphs(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load syntax treebank');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [surahNumber, ayahNumber, corpusAnalysis, verseFallbackWords, reloadNonce]);

  const wordTranslationByPos = useMemo(() => {
    const map = new Map<number, string>();
    verse.words.forEach((w, idx) => {
      const gloss = w.customTranslation || w.fetchedTranslation;
      if (gloss) {
        map.set(w.position, gloss);
        if (!map.has(idx + 1)) map.set(idx + 1, gloss);
      }
    });
    return map;
  }, [verse.words]);

  const getSvgRef = (graphId: string): React.RefObject<SVGSVGElement | null> => {
    let r = svgRefs.current.get(graphId);
    if (!r) {
      r = { current: null };
      svgRefs.current.set(graphId, r);
    }
    return r;
  };

  const handleExportSvgOrPng = (graph: SyntaxTreeGraph, format: 'svg' | 'png') => {
    const refObj = svgRefs.current.get(graph.id);
    const svgEl = refObj?.current;
    if (!svgEl) return;

    const layout = computeCorpusLayout(graph, showEnglish);
    const cloned = svgEl.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cloned.setAttribute('width', String(layout.width));
    cloned.setAttribute('height', String(layout.height));

    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', String(layout.width));
    bgRect.setAttribute('height', String(layout.height));
    bgRect.setAttribute('fill', isDark ? '#0b1115' : '#fafcfd');
    cloned.insertBefore(bgRect, cloned.firstChild);

    const svgStr = new XMLSerializer().serializeToString(cloned);
    const filename = `syntax-tree-${graph.verseKey.replace(':', '-')}-p${graph.graphIndex}`;

    if (format === 'svg') {
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}.svg`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = layout.width * scale;
      canvas.height = layout.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${filename}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  if (loading) {
    return (
      <div className="mx-auto my-14 flex max-w-md flex-col items-center rounded-2xl border border-[#dde4e8] bg-[#ffffff] p-8 text-center dark:border-[#1f2c34] dark:bg-[#11191f]">
        <Loader2 className="h-8 w-8 animate-spin text-[#0f766e] dark:text-[#2dd4bf]" />
        <p className="mt-4 text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
          Loading Dependency Syntax Tree
        </p>
        <p className="mt-1.5 text-xs text-[#5e7280] dark:text-[#8ba0ad]">
          {LOAD_LABELS[loadStatus]}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto my-12 max-w-md rounded-2xl border border-rose-500/30 bg-[#ffffff] p-6 text-center dark:bg-[#11191f]">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-500" />
        <h3 className="mt-3 text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
          Could not load Corpus Syntax Tree
        </h3>
        <p className="mt-1.5 text-xs text-[#5e7280] dark:text-[#8ba0ad]">{error}</p>
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d625b] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (graphs.length === 0) return null;

  const primarySource = graphs[0].source;
  const sourceBadge =
    primarySource === 'official-treebank'
      ? {
          label: 'Quranic Arabic Corpus Treebank (University of Leeds)',
          className:
            'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-300',
        }
      : primarySource === 'noorbayan-treebank'
        ? {
            label: 'NoorBayan Extended Quranic Treebank (EQTB)',
            className:
              'border-teal-500/35 bg-teal-500/10 text-teal-800 dark:border-teal-400/30 dark:text-teal-300',
          }
        : {
            label: 'Morphology Token View (No multi-word tree edges)',
            className:
              'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:text-amber-300',
          };

  return (
    <div className="space-y-4">
      {/* Top Bar: Source Badge + Fit Toggle + Language Toggle + Apply Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dde4e8] bg-[#ffffff] px-2.5 py-2 sm:px-3.5 sm:py-2.5 dark:border-[#1f2c34] dark:bg-[#11191f]">
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold ${sourceBadge.className}`}
        >
          <CheckCircle2 className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
          <span className="truncate max-w-[200px] sm:max-w-none">{sourceBadge.label}</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label="Syntax tree zoom controls"
            className="inline-flex items-center rounded-lg border border-[#cfd9df] bg-[#f8fafb] p-0.5 dark:border-[#263742] dark:bg-[#141f26]"
          >
            <button
              type="button"
              onClick={() => {
                setFitToScreen(false);
                setInlineZoom((prev) => {
                  const base = fitToScreen ? Math.min(prev, 0.85) : prev;
                  const step = base <= 0.35 ? 0.05 : base <= 0.65 ? 0.1 : 0.15;
                  return Math.max(0.15, Number((base - step).toFixed(2)));
                });
              }}
              disabled={!fitToScreen && inlineZoom <= 0.151}
              title="Zoom out syntax tree"
              aria-label="Zoom out syntax tree"
              className="rounded-md p-1 text-[#4c606e] hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-35 dark:text-[#90a5b3] dark:hover:bg-[#1d2b34] dark:hover:text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (fitToScreen) {
                  setFitToScreen(false);
                  setInlineZoom(1);
                } else {
                  setFitToScreen(true);
                }
              }}
              title={fitToScreen ? 'Switch to 100% scrollable view' : 'Fit entire syntax tree to screen'}
              className={`font-mono-tabular rounded-md px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                fitToScreen
                  ? 'bg-teal-500/15 text-[#0f766e] dark:bg-teal-400/15 dark:text-[#2dd4bf]'
                  : 'text-[#314452] hover:bg-[#e9f0f3] dark:text-[#c7d6df] dark:hover:bg-[#1d2b34]'
              }`}
            >
              {fitToScreen ? 'Fit' : `${Math.round(inlineZoom * 100)}%`}
            </button>
            <button
              type="button"
              onClick={() => {
                setFitToScreen(false);
                setInlineZoom((prev) => {
                  const base = fitToScreen ? Math.max(prev, 0.85) : prev;
                  const step = base < 0.35 ? 0.05 : base < 0.65 ? 0.1 : 0.15;
                  return Math.min(2.2, Number((base + step).toFixed(2)));
                });
              }}
              disabled={!fitToScreen && inlineZoom >= 2.199}
              title="Zoom in syntax tree"
              aria-label="Zoom in syntax tree"
              className="rounded-md p-1 text-[#4c606e] hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-35 dark:text-[#90a5b3] dark:hover:bg-[#1d2b34] dark:hover:text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowEnglish((v) => !v)}
            className="rounded-lg border border-[#cfd9df] bg-[#f8fafb] px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-[#314452] hover:border-teal-500 hover:text-[#0f766e] dark:border-[#263742] dark:bg-[#141f26] dark:text-[#b4c6d1] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
          >
            {showEnglish ? 'AR+EN' : 'AR'}
          </button>

          <button
            type="button"
            onClick={() => onApplyTreeToCanvas(verse.id, graphs)}
            className="inline-flex items-center gap-1 rounded-lg border border-teal-600/35 bg-teal-500/10 px-2.5 py-1 text-[10px] sm:px-3 sm:text-[11px] font-semibold text-[#0f766e] transition-colors hover:bg-teal-500/20 dark:border-teal-400/35 dark:text-[#2dd4bf] cursor-pointer"
          >
            <GitBranch className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            Apply to Canvas
          </button>
        </div>
      </div>

      {/* Stacked Sentence Parts (`Part 1 of 2`, `Part 2 of 2`, matching Quranics.app!) */}
      <div className="space-y-5">
        {graphs.map((graph) => {
          const st = graph.sentenceType;
          const stPal = st ? TONE_HEX[st.tone] : null;
          return (
            <section
              key={graph.id}
              className="rounded-2xl border border-[#dde4e8] bg-[#ffffff] p-3.5 dark:border-[#1f2c34] dark:bg-[#10181d]"
            >
              {/* Part Header */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#11191f] dark:text-[#e6edf2]">
                    {graphs.length > 1
                      ? `Part ${graph.graphIndex} of ${graphs.length}`
                      : `Verse ${graph.verseKey}`}
                  </span>
                  {st && stPal && (
                    <span
                      style={{
                        borderColor: `${stPal.stroke}55`,
                        backgroundColor: isDark ? stPal.bgDark : stPal.bgLight,
                        color: isDark ? stPal.textDark : stPal.textLight,
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                    >
                      <span className="font-arabic-ui text-[13px] leading-none">{st.arabic}</span>
                      <span className="opacity-80">{st.english}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFullscreenGraph(graph);
                      setFullscreenFit(true);
                      setFullscreenZoom(1);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#cfd9df] bg-[#f8fafb] px-2 py-1 text-[11px] font-semibold text-[#314452] hover:border-teal-500 hover:text-[#0f766e] dark:border-[#263742] dark:bg-[#141f26] dark:text-[#b4c6d1] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
                  >
                    <Maximize2 className="h-3 w-3" />
                    Full screen
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSvgOrPng(graph, 'png')}
                    title="Download PNG (2× HD)"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#cfd9df] bg-[#f8fafb] px-2 py-1 text-[11px] font-semibold text-[#314452] hover:border-teal-500 hover:text-[#0f766e] dark:border-[#263742] dark:bg-[#141f26] dark:text-[#b4c6d1] dark:hover:border-teal-400 dark:hover:text-[#2dd4bf] cursor-pointer"
                  >
                    <ImageDown className="h-3 w-3" />
                    PNG
                  </button>
                </div>
              </div>

              <SingleGraphCanvas
                graph={graph}
                showEnglish={showEnglish}
                isDark={isDark}
                zoom={inlineZoom}
                fitToScreen={fitToScreen}
                wordTranslationByPos={wordTranslationByPos}
                svgRefExternal={getSvgRef(graph.id)}
              />
            </section>
          );
        })}
      </div>

      {/* Compact Legend Footer */}
      <div className="flex flex-wrap items-center gap-3 px-1 text-[11px] text-[#5e7280] dark:text-[#869ba8]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
          فعل Verb
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          اسم / حرف نصب Noun / Anna
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-400" />
          اسم علم / ضمير PN / Pron
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          حرف جر Prep
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
          صفة / جواب Adj / Result
        </span>
        <span className="opacity-75">· Hover or tap any arc to inspect</span>
      </div>

      {/* Full-Screen Zoomable Diagram Overlay */}
      {fullscreenGraph && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex flex-col bg-[#f4f7f9] dark:bg-[#080d10]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#dde4e8] bg-[#ffffff] px-4 py-3 dark:border-[#1c2932] dark:bg-[#0f171c]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
                {fullscreenGraph.verseKey}
                {graphs.length > 1
                  ? ` · Part ${fullscreenGraph.graphIndex} of ${graphs.length}`
                  : ''}
              </span>
              {fullscreenGraph.sentenceType && (
                <span className="font-arabic-ui text-sm text-[#0f766e] dark:text-[#2dd4bf]">
                  {fullscreenGraph.sentenceType.arabic}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-[#cfd9df] bg-[#f8fafb] p-0.5 dark:border-[#263742] dark:bg-[#141f26]">
                <button
                  type="button"
                  onClick={() => {
                    setFullscreenFit(false);
                    setFullscreenZoom((prev) => {
                      const base = fullscreenFit ? Math.min(prev, 0.85) : prev;
                      const step = base <= 0.35 ? 0.05 : base <= 0.65 ? 0.1 : 0.15;
                      return Math.max(0.15, Number((base - step).toFixed(2)));
                    });
                  }}
                  disabled={!fullscreenFit && fullscreenZoom <= 0.151}
                  title="Zoom out to see the whole tree"
                  aria-label="Zoom out"
                  className="rounded-md p-1.5 text-[#4c606e] hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-35 dark:text-[#90a5b3] dark:hover:bg-[#1d2b34] dark:hover:text-white cursor-pointer disabled:cursor-not-allowed"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (fullscreenFit) {
                      setFullscreenFit(false);
                      setFullscreenZoom(1);
                    } else {
                      setFullscreenFit(true);
                    }
                  }}
                  title={fullscreenFit ? 'Reset to 100% view' : 'Fit entire tree to screen'}
                  className={`font-mono-tabular rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    fullscreenFit
                      ? 'bg-teal-500/15 text-[#0f766e] dark:bg-teal-400/15 dark:text-[#2dd4bf]'
                      : 'text-[#314452] hover:bg-[#e9f0f3] dark:text-[#c7d6df] dark:hover:bg-[#1d2b34]'
                  }`}
                >
                  {fullscreenFit ? 'Fit' : `${Math.round(fullscreenZoom * 100)}%`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFullscreenFit(false);
                    setFullscreenZoom((prev) => {
                      const base = fullscreenFit ? Math.max(prev, 0.85) : prev;
                      const step = base < 0.35 ? 0.05 : base < 0.65 ? 0.1 : 0.15;
                      return Math.min(2.2, Number((base + step).toFixed(2)));
                    });
                  }}
                  disabled={!fullscreenFit && fullscreenZoom >= 2.199}
                  title="Zoom in"
                  aria-label="Zoom in"
                  className="rounded-md p-1.5 text-[#4c606e] hover:bg-[#e9f0f3] hover:text-[#11191f] disabled:opacity-35 dark:text-[#90a5b3] dark:hover:bg-[#1d2b34] dark:hover:text-white cursor-pointer disabled:cursor-not-allowed"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFullscreenGraph(null)}
                aria-label="Close full screen syntax tree"
                className="rounded-lg border border-[#cfd9df] bg-[#f8fafb] p-1.5 text-[#314452] hover:text-[#11191f] dark:border-[#263742] dark:bg-[#141f26] dark:text-[#b4c6d1] dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-center overflow-auto p-2 sm:p-4">
            <SingleGraphCanvas
              graph={fullscreenGraph}
              showEnglish={showEnglish}
              isDark={isDark}
              zoom={fullscreenZoom}
              fitToScreen={fullscreenFit}
              wordTranslationByPos={wordTranslationByPos}
            />
          </div>
        </div>
      )}
    </div>
  );
}
