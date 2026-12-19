import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PHONEME_BY_ID } from '../data/phonemes';
import { MINIMAL_PAIRS } from '../data/tracksAndPairs';
import type { UserProgress } from '../types/phonetics';
import { fetchTtsBlob, playSequence, playTts, stopAllAudio } from '../utils/audioPlayer';
import { getQuizAccuracy } from '../utils/phoneticsLogic';
import { LipViewSVG } from './LipViewSVG';
import { VocalTractSVG } from './VocalTractSVG';

interface ContrastLabViewProps {
  progress: UserProgress;
  onQuizAnswer: (pairId: string, isCorrect: boolean) => void;
  onOpenPhoneme: (phonemeId: string) => void;
}

type LabMode = 'overlay' | 'quiz';

export function ContrastLabView({
  progress,
  onQuizAnswer,
  onOpenPhoneme,
}: ContrastLabViewProps) {
  const [selectedPairId, setSelectedPairId] = useState(MINIMAL_PAIRS[0].id);
  const [mode, setMode] = useState<LabMode>('overlay');
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Quiz state
  const [quizWordIdx, setQuizWordIdx] = useState(0);
  const [quizTargetSide, setQuizTargetSide] = useState<'A' | 'B'>('A');
  const [quizGuess, setQuizGuess] = useState<'A' | 'B' | null>(null);
  const [quizPlayed, setQuizPlayed] = useState(false);

  const pair = MINIMAL_PAIRS.find((p) => p.id === selectedPairId) ?? MINIMAL_PAIRS[0];
  const phonemeA = PHONEME_BY_ID[pair.phonemeAId];
  const phonemeB = PHONEME_BY_ID[pair.phonemeBId];
  const accuracy = getQuizAccuracy(progress.quizStats);

  const nextQuizQuestion = (targetPair = pair) => {
    stopAllAudio();
    const nextIdx = Math.floor(Math.random() * targetPair.words.length);
    const nextSide: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
    setQuizWordIdx(nextIdx);
    setQuizTargetSide(nextSide);
    setQuizGuess(null);
    setQuizPlayed(false);
    setAudioError(null);
  };

  useEffect(() => {
    stopAllAudio();
    setAudioError(null);
    setQuizWordIdx(0);
    setQuizTargetSide(Math.random() < 0.5 ? 'A' : 'B');
    setQuizGuess(null);
    setQuizPlayed(false);
  }, [selectedPairId]);

  useEffect(() => {
    return () => stopAllAudio();
  }, []);

  const quizWord = pair.words[quizWordIdx % pair.words.length] ?? pair.words[0];
  const targetWordText = quizTargetSide === 'A' ? quizWord.wordA : quizWord.wordB;
  const targetWordClean = targetWordText.replace('*', '');

  const handlePlayWord = async (word: string, key: string) => {
    setAudioError(null);
    setLoadingKey(key);
    await playTts({
      text: word.replace('*', ''),
      voice: progress.voice,
      style: 'Clear standard General American English single word pronunciation.',
      onStart: () => setLoadingKey(null),
      onError: (msg) => {
        setLoadingKey(null);
        setAudioError(msg);
      },
    });
  };

  const handlePlayPairSequence = async (wordA: string, wordB: string, key: string) => {
    setAudioError(null);
    setLoadingKey(key);
    try {
      const style = 'Clear standard General American English single word pronunciation.';
      const [resA, resB] = await Promise.all([
        fetchTtsBlob(wordA.replace('*', ''), progress.voice, style),
        fetchTtsBlob(wordB.replace('*', ''), progress.voice, style),
      ]);
      setLoadingKey(null);
      await playSequence([resA.url, resB.url], 1.0, 420);
    } catch (err) {
      setLoadingKey(null);
      setAudioError(err instanceof Error ? err.message : '音频加载失败，请重试。');
    }
  };

  const handlePlayQuizAudio = async () => {
    setQuizPlayed(true);
    await handlePlayWord(targetWordClean, 'quiz');
  };

  const handleGuess = (side: 'A' | 'B') => {
    if (quizGuess !== null) return;
    setQuizGuess(side);
    onQuizAnswer(pair.id, side === quizTargetSide);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            易混音对比实验室
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            精选 12 组中国学习者最容易混淆的美音对立。支持 A/B 口腔舌位叠影对比与盲听辩音测验。
          </p>
        </div>

        {/* Mode Segmented Switch */}
        <div
          className="flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1"
          role="tablist"
          aria-label="对比模式"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'overlay'}
            onClick={() => setMode('overlay')}
            className={`cursor-pointer whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'overlay'
                ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            口腔叠影对比
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'quiz'}
            onClick={() => setMode('quiz')}
            className={`cursor-pointer whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              mode === 'quiz'
                ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            盲听辩音测验
          </button>
        </div>
      </div>

      {/* Main layout: sidebar selector + workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* 12 Minimal Pair Groups Selector */}
        <div className="surface-card rounded-xl p-3 lg:col-span-3">
          <p className="px-2 pb-2 text-xs font-semibold text-[var(--text-muted)]">
            选择易混音组（12）
          </p>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
            {MINIMAL_PAIRS.map((item) => {
              const active = item.id === pair.id;
              const missed = progress.quizStats.missedPairIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedPairId(item.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="font-ipa text-sm">{item.title}</span>
                  {missed && (
                    <span className="text-[11px] font-normal text-[var(--accent-voiced)]">
                      待巩固
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace */}
        <div className="space-y-5 lg:col-span-9">
          {audioError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg bg-[var(--accent-voiced-soft)] px-4 py-3 text-sm text-[var(--accent-voiced)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{audioError}</span>
            </div>
          )}

          {mode === 'overlay' ? (
            <>
              {/* Header & Pain Point */}
              <div className="surface-card space-y-5 rounded-xl p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                  <div>
                    <h2 className="font-ipa text-2xl font-semibold text-[var(--text-primary)]">
                      {pair.title}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{pair.painPoint}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => onOpenPhoneme(phonemeA.id)}
                      className="cursor-pointer whitespace-nowrap text-[var(--accent-primary)] hover:underline"
                    >
                      精学 {phonemeA.symbol}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPhoneme(phonemeB.id)}
                      className="cursor-pointer whitespace-nowrap text-[var(--accent-voiced)] hover:underline"
                    >
                      精学 {phonemeB.symbol}
                    </button>
                  </div>
                </div>

                {/* Overlaid Sagittal Vocal Tract + Side-by-Side Lip Views */}
                <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <VocalTractSVG
                      pose={phonemeA.poseStart}
                      voiced={phonemeA.voiced}
                      airflow={phonemeA.airflow}
                      overlayPose={phonemeB.poseStart}
                      overlayVoiced={phonemeB.voiced}
                      overlayLabelA={phonemeA.symbol}
                      overlayLabelB={phonemeB.symbol}
                      showAirflow={false}
                      showLabels={false}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 lg:col-span-5 lg:grid-cols-1">
                    <LipViewSVG
                      pose={phonemeA.poseStart}
                      voiced={false}
                      label={phonemeA.symbol}
                      compact
                    />
                    <LipViewSVG
                      pose={phonemeB.poseStart}
                      voiced={true}
                      label={phonemeB.symbol}
                      compact
                    />
                  </div>
                </div>

                {/* Core Difference Table */}
                <div className="overflow-x-auto border-t border-[var(--border-hairline)] pt-4">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                        <th className="py-2 pr-4 font-semibold">差异维度</th>
                        <th className="py-2 pr-4 font-semibold text-[var(--accent-primary)]">
                          A · <span className="font-ipa">{phonemeA.symbol}</span>（虚线蓝）
                        </th>
                        <th className="py-2 font-semibold text-[var(--accent-voiced)]">
                          B · <span className="font-ipa">{phonemeB.symbol}</span>（实线红）
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {pair.diffDimensions.map((row) => (
                        <tr key={row.dimension}>
                          <td className="py-2.5 pr-4 font-semibold text-[var(--text-primary)]">
                            {row.dimension}
                          </td>
                          <td className="py-2.5 pr-4 text-[var(--text-secondary)]">
                            {row.detailA}
                          </td>
                          <td className="py-2.5 text-[var(--text-secondary)]">{row.detailB}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-sm text-[var(--text-secondary)]">
                  一眼辨别口诀：<strong className="font-semibold text-[var(--text-primary)]">{pair.quickRule}</strong>
                </p>
              </div>

              {/* Contrastive Word Pairs */}
              <div className="surface-card rounded-xl p-5 sm:p-6">
                <h3 className="font-display mb-3 text-base font-semibold text-[var(--text-primary)]">
                  最小对立词对比跟读
                </h3>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {pair.words.map((w, idx) => (
                    <div
                      key={`${w.wordA}-${w.wordB}`}
                      className="grid grid-cols-1 items-center gap-3 py-3 sm:grid-cols-12"
                    >
                      <button
                        type="button"
                        onClick={() => handlePlayWord(w.wordA, `a-${idx}`)}
                        className="flex cursor-pointer items-center gap-2.5 text-left sm:col-span-4"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                          {loadingKey === `a-${idx}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">{w.wordA}</span>
                          <span className="font-ipa ml-1.5 text-xs text-[var(--text-muted)]">
                            {w.ipaA}
                          </span>
                          <p className="text-xs text-[var(--text-muted)]">{w.meaningA}</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handlePlayWord(w.wordB, `b-${idx}`)}
                        className="flex cursor-pointer items-center gap-2.5 text-left sm:col-span-4"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-voiced-soft)] text-[var(--accent-voiced)]">
                          {loadingKey === `b-${idx}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">{w.wordB}</span>
                          <span className="font-ipa ml-1.5 text-xs text-[var(--text-muted)]">
                            {w.ipaB}
                          </span>
                          <p className="text-xs text-[var(--text-muted)]">{w.meaningB}</p>
                        </div>
                      </button>

                      <div className="sm:col-span-4 sm:text-right">
                        <button
                          type="button"
                          onClick={() => handlePlayPairSequence(w.wordA, w.wordB, `seq-${idx}`)}
                          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                        >
                          {loadingKey === `seq-${idx}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          连播对比
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            /* Blind Listening Quiz Mode */
            <div className="surface-card space-y-6 rounded-xl p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    盲听辩音：<span className="font-ipa">{pair.title}</span>
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    先点击播放听隐藏单词，再判断它包含哪个目标音标。
                  </p>
                </div>
                <div className="text-sm text-[var(--text-muted)]">
                  累计答题 <span className="font-data font-semibold text-[var(--text-primary)]">{progress.quizStats.total}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  正确率 <span className="font-data font-semibold text-[var(--accent-tense)]">{progress.quizStats.total > 0 ? `${accuracy}%` : '--'}</span>
                </div>
              </div>

              <div className="flex flex-col items-center space-y-5 py-4 text-center">
                <button
                  type="button"
                  onClick={handlePlayQuizAudio}
                  className="btn-primary flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-6 py-3 text-base font-semibold"
                >
                  {loadingKey === 'quiz' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      加载盲听音频...
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-5 w-5" />
                      {quizPlayed ? '再听一遍题目' : '播放盲听题目'}
                    </>
                  )}
                </button>

                <div className="grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={quizGuess !== null}
                    onClick={() => handleGuess('A')}
                    className={`cursor-pointer rounded-xl border p-5 text-center transition-colors disabled:cursor-default ${
                      quizGuess === null
                        ? 'border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]'
                        : quizTargetSide === 'A'
                          ? 'border-[var(--accent-tense)] bg-[var(--accent-tense-soft)]'
                          : quizGuess === 'A'
                            ? 'border-[var(--accent-voiced)] bg-[var(--accent-voiced-soft)]'
                            : 'border-[var(--border-hairline)] opacity-55'
                    }`}
                  >
                    <p className="font-ipa text-3xl font-semibold text-[var(--text-primary)]">
                      {phonemeA.symbol}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{phonemeA.nickname}</p>
                    {quizGuess !== null && (
                      <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                        {quizWord.wordA} <span className="font-ipa text-xs font-normal">{quizWord.ipaA}</span>
                      </p>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={quizGuess !== null}
                    onClick={() => handleGuess('B')}
                    className={`cursor-pointer rounded-xl border p-5 text-center transition-colors disabled:cursor-default ${
                      quizGuess === null
                        ? 'border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]'
                        : quizTargetSide === 'B'
                          ? 'border-[var(--accent-tense)] bg-[var(--accent-tense-soft)]'
                          : quizGuess === 'B'
                            ? 'border-[var(--accent-voiced)] bg-[var(--accent-voiced-soft)]'
                            : 'border-[var(--border-hairline)] opacity-55'
                    }`}
                  >
                    <p className="font-ipa text-3xl font-semibold text-[var(--text-primary)]">
                      {phonemeB.symbol}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{phonemeB.nickname}</p>
                    {quizGuess !== null && (
                      <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                        {quizWord.wordB} <span className="font-ipa text-xs font-normal">{quizWord.ipaB}</span>
                      </p>
                    )}
                  </button>
                </div>

                {quizGuess !== null && (
                  <div className="w-full max-w-lg space-y-3 border-t border-[var(--border-hairline)] pt-5">
                    {quizGuess === quizTargetSide ? (
                      <p className="flex items-center justify-center gap-2 text-base font-semibold text-[var(--accent-tense)]">
                        <CheckCircle2 className="h-5 w-5" />
                        听对了！刚才播放的是 {targetWordText}（{quizTargetSide === 'A' ? quizWord.meaningA : quizWord.meaningB}）
                      </p>
                    ) : (
                      <p className="flex items-center justify-center gap-2 text-base font-semibold text-[var(--accent-voiced)]">
                        <XCircle className="h-5 w-5" />
                        这次听混了：实际播放的是 {targetWordText}（{quizTargetSide === 'A' ? phonemeA.symbol : phonemeB.symbol}）
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => handlePlayPairSequence(quizWord.wordA, quizWord.wordB, 'quiz-replay')}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        <Play className="h-4 w-4" />
                        连播回听 {quizWord.wordA} / {quizWord.wordB}
                      </button>

                      <button
                        type="button"
                        onClick={() => nextQuizQuestion()}
                        className="btn-primary flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold"
                      >
                        <RefreshCw className="h-4 w-4" />
                        下一题
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
