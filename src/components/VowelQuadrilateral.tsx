import { useState } from 'react';
import type { PhonemeProfile } from '../types/phonetics';

interface VowelQuadrilateralProps {
  vowels: PhonemeProfile[];
  selectedId?: string;
  masteredIds: string[];
  onSelect: (phonemeId: string) => void;
}

type ChartLayer = 'monophthong' | 'diphthong';

// Carefully tuned visual positions avoiding any circle collision while preserving IPA spatial layout
const VISUAL_POSITIONS: Record<string, { x: number; y: number; endX?: number; endY?: number }> = {
  'i-long': { x: 0.08, y: 0.11 },
  'i-happy': { x: 0.21, y: 0.18 },
  'i-short': { x: 0.27, y: 0.34 },
  'eh': { x: 0.25, y: 0.62 },
  'ae': { x: 0.31, y: 0.87 },
  'er-base': { x: 0.48, y: 0.42 },
  'er-stressed': { x: 0.57, y: 0.27 },
  'schwa': { x: 0.52, y: 0.58 },
  'er-unstressed': { x: 0.66, y: 0.47 },
  'strut': { x: 0.59, y: 0.77 },
  'oo': { x: 0.88, y: 0.12 },
  'uh': { x: 0.75, y: 0.29 },
  'aw': { x: 0.89, y: 0.58 },
  'ah': { x: 0.84, y: 0.86 },
  // Diphthong layer (clean dedicated space)
  'ei': { x: 0.20, y: 0.52, endX: 0.12, endY: 0.18 },
  'ai': { x: 0.46, y: 0.86, endX: 0.22, endY: 0.24 },
  'oi': { x: 0.85, y: 0.66, endX: 0.25, endY: 0.28 },
  'ou': { x: 0.78, y: 0.50, endX: 0.84, endY: 0.18 },
  'au': { x: 0.64, y: 0.86, endX: 0.80, endY: 0.22 },
};

export function VowelQuadrilateral({
  vowels,
  selectedId,
  masteredIds,
  onSelect,
}: VowelQuadrilateralProps) {
  const [layer, setLayer] = useState<ChartLayer>('monophthong');
  const masteredSet = new Set(masteredIds);

  const toSvg = (nx: number, ny: number): [number, number] => {
    const leftTop = 74;
    const leftBottom = 158;
    const right = 456;
    const top = 48;
    const bottom = 236;
    const leftAtY = leftTop + (leftBottom - leftTop) * ny;
    return [leftAtY + (right - leftAtY) * nx, top + (bottom - top) * ny];
  };

  const chartVowels = vowels.filter((v) =>
    layer === 'monophthong'
      ? v.category === 'monophthong' || v.category === 'r-colored'
      : v.category === 'diphthong'
  );

  return (
    <div className="surface-card rounded-xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
            美式元音舌位四边图
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            横轴表示舌位前后，纵轴表示开口高低。点击任意音标直达双视角口腔工作台。
          </p>
        </div>

        <div
          className="flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1 text-xs"
          role="tablist"
          aria-label="切换元音图图层"
        >
          <button
            type="button"
            role="tab"
            aria-selected={layer === 'monophthong'}
            onClick={() => setLayer('monophthong')}
            className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 font-semibold transition-colors ${
              layer === 'monophthong'
                ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            单元音与 R 化（14）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={layer === 'diphthong'}
            onClick={() => setLayer('diphthong')}
            className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 font-semibold transition-colors ${
              layer === 'diphthong'
                ? 'bg-[var(--surface)] text-[var(--accent-tense)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            双元音滑移（5）
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 520 274"
          className="h-auto w-full min-w-[440px]"
          role="img"
          aria-label="美式英语元音舌位交互图"
        >
          <defs>
            <marker
              id="glide-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0F766E" />
            </marker>
          </defs>

          {/* Trapezoid boundary */}
          <polygon
            points="74,48 456,48 456,236 158,236"
            fill="#FAFBFD"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Horizontal height guides */}
          <line x1="102" y1="110" x2="456" y2="110" stroke="#E2E8F0" strokeDasharray="4 4" />
          <line x1="130" y1="173" x2="456" y2="173" stroke="#E2E8F0" strokeDasharray="4 4" />

          {/* Vertical front/central/back guides */}
          <line x1="265" y1="48" x2="307" y2="236" stroke="#E2E8F0" strokeDasharray="4 4" />

          {/* Axis labels */}
          <g fontSize="11.5" fill="#64748B" fontFamily="Noto Sans SC, sans-serif">
            <text x="98" y="30" textAnchor="middle">前元音（靠前）</text>
            <text x="275" y="30" textAnchor="middle">中元音</text>
            <text x="430" y="30" textAnchor="middle">后元音（靠后）</text>

            <text x="60" y="56" textAnchor="end">高 · 闭</text>
            <text x="88" y="114" textAnchor="end">中高</text>
            <text x="116" y="178" textAnchor="end">中低</text>
            <text x="144" y="240" textAnchor="end">低 · 开</text>
          </g>

          {/* Diphthong glide trajectories */}
          {layer === 'diphthong' &&
            chartVowels.map((d) => {
              const pos = VISUAL_POSITIONS[d.id] ?? d.vowelChart;
              if (!pos || pos.endX === undefined || pos.endY === undefined) return null;
              const [sx, sy] = toSvg(pos.x, pos.y);
              const [ex, ey] = toSvg(pos.endX, pos.endY);
              return (
                <g key={`glide-${d.id}`}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={ex}
                    y2={ey}
                    stroke="#0F766E"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    opacity="0.72"
                    markerEnd="url(#glide-arrow)"
                  />
                  <circle cx={ex} cy={ey} r="3.5" fill="#0F766E" opacity="0.5" />
                </g>
              );
            })}

          {/* Vowel interactive nodes */}
          {chartVowels.map((v) => {
            const pos = VISUAL_POSITIONS[v.id] ?? v.vowelChart;
            if (!pos) return null;
            const [x, y] = toSvg(pos.x, pos.y);
            const isSelected = selectedId === v.id;
            const isMastered = masteredSet.has(v.id);
            const nodeColor =
              v.category === 'diphthong'
                ? '#0F766E'
                : v.category === 'r-colored'
                  ? '#B47B00'
                  : v.tense
                    ? '#0B6E99'
                    : '#C84B31';

            return (
              <g
                key={v.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelect(v.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`选择音标 ${v.symbol} ${v.nameZh}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(v.id);
                  }
                }}
              >
                <circle
                  r={isSelected ? 19 : 16.5}
                  fill={isSelected ? nodeColor : isMastered ? '#E6F4F2' : '#FFFFFF'}
                  stroke={nodeColor}
                  strokeWidth={isSelected ? 2.4 : 1.6}
                />
                <text
                  y="4.5"
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="600"
                  fill={isSelected ? '#FFFFFF' : '#0F172A'}
                  className="font-ipa"
                >
                  {v.symbol.replaceAll('/', '')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
