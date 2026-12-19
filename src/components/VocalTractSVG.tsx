import type { AirflowType, VocalTractPose } from '../types/phonetics';

interface VocalTractSVGProps {
  pose: VocalTractPose;
  voiced: boolean;
  airflow: AirflowType;
  showLabels?: boolean;
  showAirflow?: boolean;
  overlayPose?: VocalTractPose;
  overlayVoiced?: boolean;
  overlayLabelA?: string;
  overlayLabelB?: string;
  isPlaying?: boolean;
  className?: string;
}

function buildTonguePath(p: VocalTractPose): string {
  const [tx, ty] = p.tip;
  const [bx, by] = p.blade;
  const [dx, dy] = p.dorsum;
  const [bkx, bky] = p.back;
  const [rx, ry] = p.root;

  // Lower anchor inside mandible floor so tongue always sits cleanly anchored
  const floorX = 112 + p.jawOpen * 8;
  const floorY = 186 + p.jawOpen * 18;
  const chinRootX = 166;
  const chinRootY = 236;

  // Subtle upward curl tip tweak for retroflex /r, ɝ, ɚ/
  const curlOffset = p.retroflexCurl > 0.2 ? -p.retroflexCurl * 5 : 0;

  return [
    `M ${floorX} ${floorY}`,
    `C ${floorX - 18} ${ty + 18}, ${tx - 10} ${ty + 12}, ${tx} ${ty + curlOffset}`,
    `C ${tx + 12} ${ty - 6 + curlOffset}, ${bx - 12} ${by - 6}, ${bx} ${by}`,
    `C ${bx + 18} ${by - 6}, ${dx - 16} ${dy - 6}, ${dx} ${dy}`,
    `C ${dx + 18} ${dy - 4}, ${bkx - 10} ${bky - 8}, ${bkx} ${bky}`,
    `C ${bkx + 18} ${bky + 16}, ${rx + 8} ${ry - 24}, ${rx} ${ry}`,
    `L ${rx - 10} 244`,
    `L ${chinRootX} ${chinRootY}`,
    `Z`,
  ].join(' ');
}

function buildVelumPath(velumOpen: number): string {
  // Hinge at hard-soft palate junction (188, 84)
  const endX = 246 - velumOpen * 22;
  const endY = 92 + velumOpen * 28;
  const ctrlX = 220 - velumOpen * 8;
  const ctrlY = 82 + velumOpen * 14;
  return `M 188 84 Q ${ctrlX} ${ctrlY} ${endX} ${endY} L ${endX - 6} ${endY + 12} Q ${ctrlX - 8} ${ctrlY + 12} 186 96 Z`;
}

function buildAirflowPath(pose: VocalTractPose, airflow: AirflowType): string {
  const startY = 232;
  const lipExitX = 36 - pose.lipProtrude * 8;
  const lipExitY = 136 + pose.jawOpen * 10;

  if (airflow === 'nasal') {
    // Route splits right past pharynx through open velum into nose
    return `M 236 ${startY} C 236 168, 240 120, 214 78 C 188 54, 130 56, 86 82 C 62 94, 44 100, 28 100`;
  }
  if (airflow === 'oral-stop') {
    const stopX = pose.tip[0] < 105 ? 92 : pose.dorsum[1] < 115 ? 186 : 62;
    const stopY = pose.tip[0] < 105 ? 118 : pose.dorsum[1] < 115 ? 114 : 132;
    return `M 236 ${startY} C 236 184, 232 146, 206 128 C 176 112, 132 114, ${stopX} ${stopY}`;
  }
  if (airflow === 'retroflex') {
    return `M 236 ${startY} C 236 184, 228 148, 202 126 C 178 108, 152 100, 126 102 C 102 106, 78 122, ${lipExitX} ${lipExitY}`;
  }
  return `M 236 ${startY} C 236 184, 228 144, 200 120 C 166 100, 118 108, 86 126 C 68 134, 52 136, ${lipExitX} ${lipExitY}`;
}

export function VocalTractSVG({
  pose,
  voiced,
  airflow,
  showLabels = false,
  showAirflow = true,
  overlayPose,
  overlayVoiced,
  overlayLabelA,
  overlayLabelB,
  isPlaying = false,
  className = '',
}: VocalTractSVGProps) {
  const isOverlay = Boolean(overlayPose);
  const jawAngle = pose.jawOpen * 16;
  const upperLipShift = pose.lipProtrude * 10;
  const lowerLipShift = pose.lipProtrude * 9 - pose.labiodental * 7;
  const lowerLipLift = pose.labiodental * 9;

  const accentStroke = voiced ? '#C84B31' : '#0B6E99';
  const tongueFill = isOverlay ? 'rgba(11, 110, 153, 0.14)' : voiced ? 'rgba(200, 75, 49, 0.18)' : 'rgba(11, 110, 153, 0.14)';
  const tongueStroke = isOverlay ? '#0B6E99' : accentStroke;

  const oralFlowPath = buildAirflowPath(pose, airflow === 'nasal' ? 'oral-vowel' : airflow);
  const nasalFlowPath = buildAirflowPath(pose, 'nasal');

  return (
    <div className={`relative w-full select-none ${className}`}>
      <svg
        viewBox="0 0 360 280"
        className="h-auto w-full"
        role="img"
        aria-label={
          isOverlay
            ? `口腔矢状剖面对比图：${overlayLabelA ?? 'A'} 与 ${overlayLabelB ?? 'B'}`
            : `口腔矢状剖面图：${voiced ? '浊音震动' : '清音纯气流'}`
        }
      >
        <defs>
          <clipPath id="tract-clip">
            <rect x="0" y="0" width="360" height="280" rx="12" />
          </clipPath>
          <marker
            id="arrow-blue"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0B6E99" />
          </marker>
          <marker
            id="arrow-coral"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#C84B31" />
          </marker>
          <marker
            id="arrow-amber"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#B47B00" />
          </marker>
        </defs>

        <g clipPath="url(#tract-clip)">
          {/* Quiet laboratory paper backdrop */}
          <rect x="0" y="0" width="360" height="280" fill="#FAFBFD" />

          {/* Subtle anatomical registration grid */}
          <g stroke="#EBF0F5" strokeWidth="1">
            <line x1="90" y1="0" x2="90" y2="280" />
            <line x1="180" y1="0" x2="180" y2="280" />
            <line x1="270" y1="0" x2="270" y2="280" />
            <line x1="0" y1="70" x2="360" y2="70" />
            <line x1="0" y1="140" x2="360" y2="140" />
            <line x1="0" y1="210" x2="360" y2="210" />
          </g>

          {/* Outer head silhouette & skull cutaway */}
          <path
            d="M 102 18 C 190 12, 290 36, 304 128 C 312 182, 296 226, 294 268 L 210 268 L 210 246 L 146 246 C 122 246, 98 228, 92 204 L 78 190 C 66 176, 62 152, 66 134 C 52 126, 48 112, 60 100 C 56 92, 48 88, 44 82 C 40 76, 56 54, 72 34 C 82 22, 92 18, 102 18 Z"
            fill="#EEF2F6"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Nasal cavity chamber */}
          <path
            d="M 74 96 C 68 86, 82 64, 114 48 C 154 30, 212 32, 240 56 C 254 68, 256 84, 254 108 L 254 264 L 218 264 L 218 190 C 218 164, 218 122, 206 102 C 190 88, 146 84, 102 104 Z"
            fill="#FFFFFF"
            stroke="#D5DDE6"
            strokeWidth="1.2"
          />

          {/* Hard palate & alveolar ridge bone roof */}
          <path
            d="M 78 128 C 78 110, 92 98, 112 92 C 142 82, 168 78, 190 82 L 188 96 C 166 92, 142 96, 118 106 C 102 112, 94 118, 92 128 Z"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1.2"
          />

          {/* Upper teeth */}
          <path
            d="M 80 116 L 91 116 L 89 135 C 88 138, 82 138, 81 135 Z"
            fill="#FFFFFF"
            stroke="#64748B"
            strokeWidth="1.4"
          />

          {/* Upper lip (shifts forward when protruding) */}
          <path
            d={`M ${68 - upperLipShift} 102 C ${58 - upperLipShift} 112, ${56 - upperLipShift} 126, ${64 - upperLipShift * 0.8} 134 C ${72 - upperLipShift * 0.5} 134, 80 128, 82 116 L 76 102 Z`}
            fill="#E7C9C2"
            stroke="#A87F76"
            strokeWidth="1.2"
            style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />

          {/* Animated hinged soft palate / velum */}
          <path
            d={buildVelumPath(pose.velumOpen)}
            fill={pose.velumOpen > 0.3 ? '#FDE68A' : '#E2E8F0'}
            stroke={pose.velumOpen > 0.3 ? '#B47B00' : '#94A3B8'}
            strokeWidth="1.4"
            style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />

          {/* Pharynx back wall */}
          <path
            d="M 254 68 L 254 264"
            stroke="#64748B"
            strokeWidth="2"
            fill="none"
          />

          {/* Animated lower jaw & lower teeth & lower lip */}
          <g
            transform={`rotate(${-jawAngle} 214 176)`}
            style={{ transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            {/* Mandible bone soft shape */}
            <path
              d="M 78 164 C 78 190, 92 214, 128 220 L 210 218 L 210 198 L 116 196 C 102 192, 92 178, 92 162 Z"
              fill="#E6ECF2"
              stroke="#B4C0CE"
              strokeWidth="1.1"
            />
            {/* Lower teeth */}
            <path
              d="M 81 143 L 91 143 L 90 158 L 82 158 Z"
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="1.4"
            />
            {/* Lower lip */}
            <path
              d={`M ${64 - lowerLipShift} ${142 - lowerLipLift} C ${56 - lowerLipShift} ${150 - lowerLipLift}, ${58 - lowerLipShift} 166, 76 170 L 84 156 L 80 ${142 - lowerLipLift} Z`}
              fill="#E7C9C2"
              stroke="#A87F76"
              strokeWidth="1.2"
              style={{ transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </g>

          {/* Animated Tongue Body (Primary or Phoneme A in overlay mode) */}
          <path
            d={buildTonguePath(pose)}
            fill={tongueFill}
            stroke={tongueStroke}
            strokeWidth="2.4"
            strokeDasharray={isOverlay ? '6 4' : undefined}
            strokeLinejoin="round"
            style={{ transition: 'all 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />

          {/* Tongue apex anchor dot for immediate zero-basis visual tracking */}
          <circle
            cx={pose.tip[0]}
            cy={pose.tip[1] - (pose.retroflexCurl > 0.2 ? pose.retroflexCurl * 5 : 0)}
            r="3.8"
            fill={tongueStroke}
            style={{ transition: 'all 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />

          {/* Overlay Tongue Contour (Phoneme B in Minimal Pair Lab) */}
          {overlayPose && (
            <g>
              <path
                d={buildTonguePath(overlayPose)}
                fill="rgba(200, 75, 49, 0.16)"
                stroke="#C84B31"
                strokeWidth="2.5"
                strokeLinejoin="round"
                style={{ transition: 'all 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
              <circle
                cx={overlayPose.tip[0]}
                cy={overlayPose.tip[1] - (overlayPose.retroflexCurl > 0.2 ? overlayPose.retroflexCurl * 5 : 0)}
                r="3.8"
                fill="#C84B31"
                style={{ transition: 'all 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </g>
          )}

          {/* Airflow particle paths */}
          {showAirflow && !isOverlay && (
            <g fill="none" strokeLinecap="round">
              {airflow === 'nasal' ? (
                <path
                  d={nasalFlowPath}
                  stroke="#B47B00"
                  strokeWidth="2.2"
                  strokeDasharray="6 6"
                  markerEnd="url(#arrow-amber)"
                  className={isPlaying ? 'animate-airflow-nasal' : 'opacity-80'}
                />
              ) : (
                <path
                  d={oralFlowPath}
                  stroke={voiced ? '#C84B31' : '#0B6E99'}
                  strokeWidth="2.2"
                  strokeDasharray="6 6"
                  markerEnd={voiced ? 'url(#arrow-coral)' : 'url(#arrow-blue)'}
                  className={isPlaying ? 'animate-airflow' : 'opacity-75'}
                />
              )}
              {airflow === 'oral-lateral' && (
                <path
                  d="M 122 126 Q 100 132 76 138"
                  stroke="#0F766E"
                  strokeWidth="1.6"
                  strokeDasharray="3 4"
                  opacity="0.85"
                />
              )}
            </g>
          )}

          {/* Larynx & vocal folds vibration waves */}
          <g transform="translate(236, 232)">
            <rect
              x="-14"
              y="-10"
              width="28"
              height="20"
              rx="4"
              fill={voiced || overlayVoiced ? '#FCECE8' : '#E2E8F0'}
              stroke={voiced || overlayVoiced ? '#C84B31' : '#94A3B8'}
              strokeWidth="1.2"
            />
            {voiced || overlayVoiced ? (
              <g stroke="#C84B31" strokeWidth="1.8" strokeLinecap="round" className={isPlaying ? 'animate-vocal-wave' : ''}>
                <line x1="-8" y1="-5" x2="-8" y2="5" />
                <line x1="-3" y1="-7" x2="-3" y2="7" />
                <line x1="2" y1="-5" x2="2" y2="5" />
                <line x1="7" y1="-6" x2="7" y2="6" />
              </g>
            ) : (
              <line x1="-9" y1="0" x2="9" y2="0" stroke="#64748B" strokeWidth="1.5" strokeDasharray="2 2" />
            )}
          </g>

          {/* Subtle legend inside bottom-left corner when overlay mode */}
          {isOverlay && (
            <g transform="translate(14, 246)">
              <rect x="0" y="0" width="160" height="24" rx="6" fill="rgba(255,255,255,0.92)" stroke="#DDE3EA" />
              <line x1="10" y1="12" x2="26" y2="12" stroke="#0B6E99" strokeWidth="2.5" strokeDasharray="4 3" />
              <text x="32" y="16" fontSize="11" fill="#0F172A" className="font-ipa">
                {overlayLabelA ?? 'A'}
              </text>
              <line x1="88" y1="12" x2="104" y2="12" stroke="#C84B31" strokeWidth="2.5" />
              <text x="110" y="16" fontSize="11" fill="#0F172A" className="font-ipa">
                {overlayLabelB ?? 'B'}
              </text>
            </g>
          )}

          {/* Optional Chinese anatomical guide labels */}
          {showLabels && (
            <g
              fontSize="10.5"
              fill="#334155"
              fontFamily="Noto Sans SC, sans-serif"
              style={{ paintOrder: 'stroke', stroke: '#FAFBFD', strokeWidth: 3.5, strokeLinejoin: 'round' }}
            >
              <text x="148" y="62" textAnchor="middle">鼻腔</text>
              <text x="148" y="88" textAnchor="middle">硬腭</text>
              <text x="104" y="100" textAnchor="middle">齿龈</text>
              <text x="234" y="76" textAnchor="start">软腭</text>
              <text x="272" y="148" textAnchor="start">咽壁</text>
              <text x="272" y="236" textAnchor="start">声带</text>
              <text
                x={Math.max(106, pose.tip[0] + 18)}
                y={Math.min(182, pose.tip[1] + 22)}
                textAnchor="start"
                fill={tongueStroke}
                fontWeight="600"
              >
                舌尖
              </text>
              <line x1="256" y1="232" x2="268" y2="232" stroke="#94A3B8" strokeWidth="1" />
              <line x1="256" y1="144" x2="268" y2="144" stroke="#94A3B8" strokeWidth="1" />
            </g>
          )}

          {/* Top-left subtle orientation marker */}
          <text x="14" y="22" fontSize="10.5" fill="#64748B" fontFamily="Noto Sans SC, sans-serif">
            矢状剖面（面朝左）
          </text>
        </g>
      </svg>
    </div>
  );
}
