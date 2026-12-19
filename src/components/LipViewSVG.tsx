import type { VocalTractPose } from '../types/phonetics';

interface LipViewSVGProps {
  pose: VocalTractPose;
  voiced: boolean;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function LipViewSVG({
  pose,
  voiced,
  label,
  compact = false,
  className = '',
}: LipViewSVGProps) {
  const cx = 110;
  const cy = 72;

  // Mouth width contracts when rounded, widens when spread
  const halfWidth = 48 - pose.lipRound * 26;
  // Vertical aperture between inner lip edges
  const halfHeight = 1.5 + pose.lipOpen * 26;
  const lipThickness = 9 + pose.lipProtrude * 4;
  const upperTeethHeight = Math.min(halfHeight * 0.72, pose.teethShow * 11);
  const lowerTeethHeight =
    pose.labiodental > 0.35
      ? 0
      : Math.min(halfHeight * 0.45, Math.max(0, pose.teethShow - 0.32) * 10);

  // Subtle corner pull upward for smiling tense /iː/
  const cornerLift = pose.lipRound < 0.15 && pose.teethShow > 0.5 ? -3.5 : 0;

  // Lower lip raises to touch upper teeth for /f, v/
  const labioLift = pose.labiodental * 8;

  const innerPath = [
    `M ${cx - halfWidth} ${cy + cornerLift}`,
    `Q ${cx} ${cy - halfHeight * 1.15}, ${cx + halfWidth} ${cy + cornerLift}`,
    `Q ${cx} ${cy + halfHeight * 1.25 - labioLift}, ${cx - halfWidth} ${cy + cornerLift}`,
    'Z',
  ].join(' ');

  const outerUpperPath = [
    `M ${cx - halfWidth - 9} ${cy + cornerLift}`,
    `Q ${cx - halfWidth * 0.35} ${cy - halfHeight - lipThickness}, ${cx} ${cy - halfHeight - lipThickness + 3}`,
    `Q ${cx + halfWidth * 0.35} ${cy - halfHeight - lipThickness}, ${cx + halfWidth + 9} ${cy + cornerLift}`,
    `Q ${cx} ${cy - halfHeight * 1.15}, ${cx - halfWidth} ${cy + cornerLift}`,
    'Z',
  ].join(' ');

  const outerLowerPath = [
    `M ${cx - halfWidth - 9} ${cy + cornerLift}`,
    `Q ${cx} ${cy + halfHeight * 1.25 - labioLift}, ${cx + halfWidth + 9} ${cy + cornerLift}`,
    `Q ${cx} ${cy + halfHeight + lipThickness + 5 - labioLift}, ${cx - halfWidth - 9} ${cy + cornerLift}`,
    'Z',
  ].join(' ');

  const accentStroke = voiced ? '#C84B31' : '#0B6E99';
  const descriptor =
    pose.interdental > 0.45
      ? '舌尖轻探齿间'
      : pose.labiodental > 0.45
        ? '上齿轻贴下唇'
        : pose.lipRound > 0.65
          ? '双唇收圆前嘟'
          : pose.lipOpen > 0.65
            ? '下巴大幅张开'
            : pose.lipOpen < 0.08
              ? '双唇完全闭合'
              : pose.teethShow > 0.6
                ? '嘴角微展露齿'
                : '唇形自然微开';

  return (
    <div className={`w-full select-none ${className}`}>
      <svg
        viewBox="0 0 220 144"
        className="h-auto w-full"
        role="img"
        aria-label={`正面唇形图：${descriptor}`}
      >
        <defs>
          <clipPath id={`lip-cavity-${label ?? 'main'}-${compact ? 'c' : 'f'}`}>
            <path d={innerPath} />
          </clipPath>
        </defs>

        <rect x="0" y="0" width="220" height="144" rx="10" fill="#FAFBFD" />

        {/* Subtle protrusion guide ring */}
        {pose.lipProtrude > 0.32 && (
          <ellipse
            cx={cx}
            cy={cy}
            rx={halfWidth + 16}
            ry={halfHeight + lipThickness + 9}
            fill="none"
            stroke={accentStroke}
            strokeWidth="1.2"
            strokeDasharray="4 4"
            opacity="0.45"
            style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        )}

        {/* Mouth cavity dark interior */}
        <path
          d={innerPath}
          fill="#3B2324"
          style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />

        {/* Interior elements clipped cleanly inside mouth aperture */}
        <g clipPath={`url(#lip-cavity-${label ?? 'main'}-${compact ? 'c' : 'f'})`}>
          {/* Tongue inside mouth or peeking for /θ, ð/ */}
          <ellipse
            cx={cx}
            cy={
              pose.interdental > 0.45
                ? cy + 1
                : cy + halfHeight * 0.85
            }
            rx={pose.interdental > 0.45 ? 20 : 28}
            ry={pose.interdental > 0.45 ? 9 : 14}
            fill="#DC7D75"
            style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />

          {/* Upper teeth row */}
          {upperTeethHeight > 0.8 && (
            <rect
              x={cx - 28}
              y={cy - halfHeight - 1}
              width="56"
              height={upperTeethHeight + 2}
              rx="3"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="0.9"
              style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          )}

          {/* Lower teeth row */}
          {lowerTeethHeight > 0.8 && (
            <rect
              x={cx - 24}
              y={cy + halfHeight - lowerTeethHeight + 1}
              width="48"
              height={lowerTeethHeight + 2}
              rx="3"
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="0.9"
              style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          )}
        </g>

        {/* Tongue tip visibly peeking between teeth for /θ, ð/ */}
        {pose.interdental > 0.45 && (
          <path
            d={`M ${cx - 14} ${cy + 2} Q ${cx} ${cy + 12}, ${cx + 14} ${cy + 2} Q ${cx} ${cy - 1}, ${cx - 14} ${cy + 2} Z`}
            fill="#DF817A"
            stroke="#B45750"
            strokeWidth="1"
          />
        )}

        {/* Outer lips */}
        <path
          d={outerUpperPath}
          fill="#E5B6AE"
          stroke="#A8746B"
          strokeWidth="1.2"
          style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
        <path
          d={outerLowerPath}
          fill="#E2AEA5"
          stroke="#A8746B"
          strokeWidth="1.2"
          style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />

        {/* Lip parting hairline */}
        <path
          d={`M ${cx - halfWidth - 8} ${cy + cornerLift} Q ${cx} ${cy - halfHeight * 1.12}, ${cx + halfWidth + 8} ${cy + cornerLift}`}
          fill="none"
          stroke="#8C5952"
          strokeWidth="0.8"
          opacity="0.45"
        />

        {/* Subtle label */}
        <text x="12" y="18" fontSize="10" fill="#64748B" fontFamily="Noto Sans SC, sans-serif">
          {label ? `正面唇形 · ${label}` : '正面唇形'}
        </text>
        <text
          x="110"
          y="134"
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#334155"
          fontFamily="Noto Sans SC, sans-serif"
        >
          {descriptor}
        </text>
      </svg>
    </div>
  );
}
