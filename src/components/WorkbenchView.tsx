import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Loader2,
  Play,
  Repeat,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PHONEME_BY_ID, PHONEMES } from '../data/phonemes';
import { STUDY_TRACKS } from '../data/tracksAndPairs';
import type { UserProgress, VoiceOption } from '../types/phonetics';
import { playTts, stopAllAudio } from '../utils/audioPlayer';
import { getTrackPhonemeIds, interpolatePose } from '../utils/phoneticsLogic';
import { LipViewSVG } from './LipViewSVG';
import { RecorderLab } from './RecorderLab';
import { VocalTractSVG } from './VocalTractSVG';

interface WorkbenchViewProps {
  phonemeId: string;
  progress: UserProgress;
  onSelectPhoneme: (id: string) => void;
  onToggleMastered: (id: string) => void;
  onToggleBookmarked: (id: string) => void;
  onChangeVoice: (voice: VoiceOption) => void;
  onBackToLibrary: () => void;
  onEvaluationSaved: (targetText: string, targetIpa: string, result: import('../types/phonetics').EvaluationResult) => void;
}

const SPEED_OPTIONS = [
  { rate: 0.65, label: '0.65× 慢放' },
  { rate: 0.8, label: '0.8× 精读' },
  { rate: 1.0, label: '1.0× 常速' },
];

export function WorkbenchView({
  phonemeId,
  progress,
  onSelectPhoneme,
  onToggleMastered,
  onToggleBookmarked,
  onChangeVoice,
  onBackToLibrary,
  onEvaluationSaved,
}: WorkbenchViewProps) {
  const phoneme = PHONEME_BY_ID[phonemeId] ?? PHONEMES[0];
  const hasGlide = Boolean(phoneme.poseEnd);

  const [phaseT, setPhaseT] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const [showAirflow, setShowAirflow] = useState(true);
  const [rate, setRate] = useState(1.0);
  const [loop, setLoop] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [activeExampleIdx, setActiveExampleIdx] = useState(0);

  const cancelRef = useRef<(() => void) | null>(null);

  // Order prev/next by active track if phoneme is in it, else full 44 list
  const orderedIds = useMemo(() => {
    const activeTrack = STUDY_TRACKS.find((t) => t.id === progress.selectedTrackId);
    const trackIds = activeTrack ? getTrackPhonemeIds(activeTrack) : [];
    return trackIds.includes(phoneme.id) ? trackIds : PHONEMES.map((p) => p.id);
  }, [progress.selectedTrackId, phoneme.id]);

  const currentIdx = orderedIds.indexOf(phoneme.id);
  const prevId = currentIdx > 0 ? orderedIds[currentIdx - 1] : null;
  const nextId = currentIdx >= 0 && currentIdx < orderedIds.length - 1 ? orderedIds[currentIdx + 1] : null;

  useEffect(() => {
    stopAllAudio();
    cancelRef.current?.();
    cancelRef.current = null;
    setPhaseT(0);
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setActiveAudioKey(null);
    setAudioError(null);
    setActiveExampleIdx(0);
  }, [phoneme.id]);

  useEffect(() => {
    return () => {
      cancelRef.current?.();
      stopAllAudio();
    };
  }, []);

  const currentPose = useMemo(
    () => interpolatePose(phoneme.poseStart, phoneme.poseEnd, phaseT),
    [phoneme.poseStart, phoneme.poseEnd, phaseT]
  );

  const isMastered = progress.masteredIds.includes(phoneme.id);
  const isBookmarked = progress.bookmarkedIds.includes(phoneme.id);
  const selectedExample = phoneme.examples[activeExampleIdx] ?? phoneme.examples[0];

  const handleStop = () => {
    cancelRef.current?.();
    cancelRef.current = null;
    stopAllAudio();
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setActiveAudioKey(null);
  };

  const handlePlay = async (text: string, key: string, overrideRate?: number) => {
    if (isPlaying && activeAudioKey === key) {
      handleStop();
      return;
    }
    handleStop();
    setAudioError(null);
    setIsLoadingAudio(true);
    setActiveAudioKey(key);

    const cancel = await playTts({
      text,
      voice: progress.voice,
      style: phoneme.ttsStyle,
      rate: overrideRate ?? rate,
      loop: key === 'main' ? loop : false,
      onStart: () => {
        setIsLoadingAudio(false);
        setIsPlaying(true);
      },
      onProgress: (t) => {
        if (hasGlide) {
          setPhaseT(t);
        }
      },
      onEnd: () => {
        setIsPlaying(false);
        setActiveAudioKey(null);
        if (hasGlide && !loop) {
          setPhaseT(1);
        }
      },
      onError: (msg) => {
        setIsLoadingAudio(false);
        setIsPlaying(false);
        setActiveAudioKey(null);
        setAudioError(msg);
      },
    });
    cancelRef.current = cancel;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top context strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToLibrary}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            返回总库
          </button>
          <span aria-hidden="true" className="text-[var(--border-hairline)]">|</span>
          <span className="font-ipa text-3xl font-semibold text-[var(--text-primary)]">
            {phoneme.symbol}
          </span>
          <div>
            <h1 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {phoneme.nameZh}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              {phoneme.categoryLabel} · {phoneme.durationLabel} · {phoneme.nickname}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleBookmarked(phoneme.id)}
            aria-label={isBookmarked ? '取消收藏音标' : '收藏音标'}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              isBookmarked
                ? 'border-[#E6C775] bg-[var(--accent-nasal-soft)] text-[var(--accent-nasal)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
            {isBookmarked ? '已收藏' : '收藏'}
          </button>

          <button
            type="button"
            onClick={() => onToggleMastered(phoneme.id)}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isMastered
                ? 'border-[#9AD0CA] bg-[var(--accent-tense-soft)] text-[var(--accent-tense)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {isMastered ? '已掌握' : '标记已掌握'}
          </button>
        </div>
      </div>

      {/* Main 2-zone interactive studio */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Interactive Stage: Dual-View Vocal Tract + Lip View */}
        <div className="surface-card space-y-4 rounded-xl p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Dual-coded voicing / nasal state text */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span
                className={`flex items-center gap-1.5 ${
                  phoneme.voiced ? 'text-[var(--accent-voiced)]' : 'text-[var(--accent-primary)]'
                }`}
              >
                {phoneme.voiced ? <Waves className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {phoneme.voiced ? '浊音 · 声带震动' : '清音 · 纯气流'}
              </span>
              {phoneme.nasal && (
                <span className="text-[var(--accent-nasal)]">· 鼻腔出气</span>
              )}
              {phoneme.tense && (
                <span className="text-[var(--accent-tense)]">· 肌肉紧绷</span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                解剖标注
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={showAirflow}
                  onChange={(e) => setShowAirflow(e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                气流路线
              </label>
            </div>
          </div>

          <VocalTractSVG
            pose={currentPose}
            voiced={phoneme.voiced}
            airflow={phoneme.airflow}
            showLabels={showLabels}
            showAirflow={showAirflow}
            isPlaying={isPlaying}
          />

          <div className="grid grid-cols-1 items-center gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <LipViewSVG pose={currentPose} voiced={phoneme.voiced} />
            </div>

            <div className="space-y-3 sm:col-span-6">
              {hasGlide ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <label htmlFor="phase-slider" className="font-semibold text-[var(--text-primary)]">
                      动作滑动进度
                    </label>
                    <span className="font-data">{Math.round(phaseT * 100)}%</span>
                  </div>
                  <input
                    id="phase-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={phaseT}
                    onChange={(e) => setPhaseT(Number(e.target.value))}
                    className="atlas-slider w-full"
                  />
                  <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                    <button type="button" onClick={() => setPhaseT(0)} className="cursor-pointer hover:text-[var(--accent-primary)]">
                      起音口型
                    </button>
                    <button type="button" onClick={() => setPhaseT(0.5)} className="cursor-pointer hover:text-[var(--accent-primary)]">
                      过渡中段
                    </button>
                    <button type="button" onClick={() => setPhaseT(1)} className="cursor-pointer hover:text-[var(--accent-primary)]">
                      收音目标
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">摸喉自检</p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {phoneme.throatCheck}
                  </p>
                </div>
              )}

              <div className="border-t border-[var(--border-hairline)] pt-2.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">核心肌肉记忆</p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--accent-primary)]">
                  {phoneme.mnemonic}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Control & Concept Deck */}
        <div className="space-y-5 lg:col-span-5">
          {/* Audio Control Deck */}
          <div className="surface-card space-y-4 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                标准美音示范
              </h2>
              {/* Voice selector */}
              <div className="flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-0.5 text-xs">
                {(['Kore', 'Fenrir'] as VoiceOption[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onChangeVoice(v)}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      progress.voice === v
                        ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {v === 'Kore' ? '美音女声' : '美音男声'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handlePlay(phoneme.ttsPrompt, 'main')}
                className="btn-primary flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold"
              >
                {isLoadingAudio && activeAudioKey === 'main' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    加载音频...
                  </>
                ) : isPlaying && activeAudioKey === 'main' ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    停止播放
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    播放示范音与例词
                  </>
                )}
              </button>

              <button
                type="button"
                aria-label={loop ? '关闭循环跟读' : '开启循环跟读'}
                aria-pressed={loop}
                onClick={() => setLoop((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  loop
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Repeat className="h-4 w-4" />
                循环
              </button>
            </div>

            {/* Speed selector */}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface-subtle)] p-1">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.rate}
                  type="button"
                  onClick={() => setRate(opt.rate)}
                  className={`cursor-pointer whitespace-nowrap rounded-md py-1.5 text-xs font-semibold transition-colors ${
                    rate === opt.rate
                      ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {audioError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--accent-voiced-soft)] px-3 py-2 text-xs text-[var(--accent-voiced)]"
              >
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {audioError}
                </span>
                <button
                  type="button"
                  onClick={() => handlePlay(phoneme.ttsPrompt, 'main')}
                  className="cursor-pointer font-semibold underline"
                >
                  重试
                </button>
              </div>
            )}
          </div>

          {/* Step-by-step muscle guide */}
          <div className="surface-card space-y-4 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              三步口腔肌肉发力
            </h2>
            <ol className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {phoneme.steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="font-data mt-0.5 text-xs font-semibold text-[var(--accent-primary)]">
                    0{i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <div className="border-t border-[var(--border-hairline)] pt-3.5">
              <p className="text-xs font-semibold text-[var(--accent-voiced)]">常见中式避坑</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                {phoneme.pitfall}
              </p>
            </div>
          </div>

          {/* Example words */}
          <div className="surface-card space-y-3 rounded-xl p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                核心示范词
              </h2>
              <span className="text-xs text-[var(--text-muted)]">点击试听并设为跟读目标</span>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {phoneme.examples.map((ex, idx) => {
                const isSelectedEx = idx === activeExampleIdx;
                const key = `ex-${ex.word}`;
                return (
                  <div
                    key={ex.word}
                    className={`flex items-center justify-between gap-3 py-2.5 ${
                      isSelectedEx ? 'text-[var(--accent-primary)]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveExampleIdx(idx);
                        void handlePlay(ex.ttsText, key);
                      }}
                      className="flex flex-1 cursor-pointer items-center gap-3 text-left"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[var(--accent-primary)]">
                        {isLoadingAudio && activeAudioKey === key ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div>
                        <span className="font-semibold text-[var(--text-primary)]">{ex.word}</span>
                        <span className="font-ipa ml-2 text-xs text-[var(--text-muted)]">
                          {ex.ipa}
                        </span>
                      </div>
                    </button>
                    <span className="text-xs text-[var(--text-muted)]">{ex.meaning}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Recording & AI Evaluation Drawer */}
      <RecorderLab
        targetText={selectedExample.word}
        targetIpa={selectedExample.ipa}
        ttsText={selectedExample.ttsText}
        ttsStyle={`Clear General American pronunciation of the word "${selectedExample.word}"`}
        phonemeFocus={`${phoneme.symbol}（${phoneme.muscleSummary}）。注意避坑：${phoneme.pitfall}`}
        voice={progress.voice}
        onEvaluated={(res) => onEvaluationSaved(selectedExample.word, selectedExample.ipa, res)}
      />

      {/* Previous / Next Phoneme navigation */}
      <div className="flex items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-5">
        {prevId && PHONEME_BY_ID[prevId] ? (
          <button
            type="button"
            onClick={() => onSelectPhoneme(prevId)}
            className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>
              上一个：<span className="font-ipa font-semibold">{PHONEME_BY_ID[prevId].symbol}</span>{' '}
              {PHONEME_BY_ID[prevId].nickname}
            </span>
          </button>
        ) : (
          <div />
        )}

        {nextId && PHONEME_BY_ID[nextId] ? (
          <button
            type="button"
            onClick={() => onSelectPhoneme(nextId)}
            className="btn-primary flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
          >
            <span>
              下一个：<span className="font-ipa">{PHONEME_BY_ID[nextId].symbol}</span>{' '}
              {PHONEME_BY_ID[nextId].nickname}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div />
        )}
      </div>
    </div>
  );
}
