import { AlertCircle, Loader2, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { PHONEME_BY_ID } from '../data/phonemes';
import { CHECKUP_CHALLENGES } from '../data/tracksAndPairs';
import type { EvaluationResult, UserProgress, VoiceOption } from '../types/phonetics';
import { playTts } from '../utils/audioPlayer';
import { RecorderLab } from './RecorderLab';

interface CheckupViewProps {
  progress: UserProgress;
  onChangeVoice: (voice: VoiceOption) => void;
  onEvaluationSaved: (targetText: string, targetIpa: string, result: EvaluationResult) => void;
  onOpenPhoneme: (phonemeId: string) => void;
}

const KIND_LABELS = {
  word: '核心词组',
  phrase: '高频短句',
  twister: '绕口令',
};

export function CheckupView({
  progress,
  onChangeVoice,
  onEvaluationSaved,
  onOpenPhoneme,
}: CheckupViewProps) {
  const [selectedId, setSelectedId] = useState(CHECKUP_CHALLENGES[0].id);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const challenge =
    CHECKUP_CHALLENGES.find((c) => c.id === selectedId) ?? CHECKUP_CHALLENGES[0];

  const handlePlayModel = async () => {
    setAudioError(null);
    setLoadingAudio(true);
    await playTts({
      text: challenge.text,
      voice: progress.voice,
      style: 'Clear natural General American English pronunciation teacher reading calmly and distinctly.',
      onStart: () => setLoadingAudio(false),
      onError: (msg) => {
        setLoadingAudio(false);
        setAudioError(msg);
      },
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            发音体检与 AI 听音纠错
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            挑选易错词组、高频短句或经典绕口令，录制并对比双轨波形，获取分部位肌肉发力诊断。
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1 text-xs">
          {(['Kore', 'Fenrir'] as VoiceOption[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onChangeVoice(v)}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 font-semibold transition-colors ${
                progress.voice === v
                  ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {v === 'Kore' ? '美音女声' : '美音男声'}
            </button>
          ))}
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Challenge selector */}
        <div className="surface-card rounded-xl p-3 lg:col-span-4">
          <p className="px-2 pb-2 text-xs font-semibold text-[var(--text-muted)]">
            选择体检题库（{CHECKUP_CHALLENGES.length}）
          </p>
          <div className="space-y-1">
            {CHECKUP_CHALLENGES.map((item) => {
              const active = item.id === challenge.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setAudioError(null);
                  }}
                  className={`w-full cursor-pointer rounded-lg px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary-soft)]'
                      : 'hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                      {KIND_LABELS[item.kind]}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">{item.text}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active challenge + recorder */}
        <div className="space-y-5 lg:col-span-8">
          <div className="surface-card space-y-4 rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--text-muted)]">
                  {KIND_LABELS[challenge.kind]} · {challenge.title}
                </p>
                <h2 className="font-display mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                  {challenge.text}
                </h2>
                <p className="font-ipa mt-1.5 text-sm text-[var(--text-secondary)]">
                  {challenge.ipa}
                </p>
              </div>

              <button
                type="button"
                onClick={handlePlayModel}
                className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
              >
                {loadingAudio ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" />
                )}
                听标准示范
              </button>
            </div>

            {audioError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg bg-[var(--accent-voiced-soft)] px-3 py-2 text-xs text-[var(--accent-voiced)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{audioError}</span>
              </div>
            )}

            <p className="text-sm text-[var(--text-secondary)]">
              观察要点：{challenge.tip}
            </p>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
              <span className="text-[var(--text-muted)]">涉及重点音标：</span>
              {challenge.focusPhonemeIds.map((pid) => {
                const p = PHONEME_BY_ID[pid];
                if (!p) return null;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onOpenPhoneme(pid)}
                    className="font-ipa cursor-pointer rounded-md border border-[var(--border-hairline)] px-2.5 py-1 font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
                  >
                    {p.symbol} {p.nickname}
                  </button>
                );
              })}
            </div>
          </div>

          <RecorderLab
            targetText={challenge.text}
            targetIpa={challenge.ipa}
            ttsText={challenge.text}
            ttsStyle="Clear natural General American English pronunciation teacher."
            phonemeFocus={challenge.tip}
            voice={progress.voice}
            onEvaluated={(res) => onEvaluationSaved(challenge.text, challenge.ipa, res)}
          />
        </div>
      </div>

      {/* Recent Evaluation History */}
      {progress.evaluationHistory.length > 0 && (
        <section className="surface-card rounded-xl p-6">
          <h3 className="font-display mb-3 text-base font-semibold text-[var(--text-primary)]">
            近期 AI 体检记录（仅保存在本机）
          </h3>
          <div className="divide-y divide-[var(--border-hairline)]">
            {progress.evaluationHistory.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-1 items-center gap-2 py-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.targetText}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">{item.timestamp}</p>
                </div>
                <div className="text-sm text-[var(--text-secondary)] sm:col-span-5">
                  {item.result.verdict}
                </div>
                <div className="font-data text-right text-base font-semibold text-[var(--accent-primary)] sm:col-span-2">
                  {item.result.score} / 100
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
