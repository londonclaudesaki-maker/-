import { ArrowRight, CheckCircle2, Headphones, Mic } from 'lucide-react';
import { useState } from 'react';
import { PHONEME_BY_ID } from '../data/phonemes';
import { STUDY_TRACKS } from '../data/tracksAndPairs';
import type { AppView, StudyTrack, UserProgress } from '../types/phonetics';
import {
  computeTrackProgress,
  getNextPhonemeInTrack,
  getQuizAccuracy,
} from '../utils/phoneticsLogic';
import { VocalTractSVG } from './VocalTractSVG';

interface PathsViewProps {
  progress: UserProgress;
  onSelectTrack: (trackId: StudyTrack['id']) => void;
  onOpenPhoneme: (phonemeId: string) => void;
  onNavigate: (view: AppView) => void;
}

const PREVIEW_IDS = ['th-voiceless', 'i-long', 'r', 'ng'];

export function PathsView({
  progress,
  onSelectTrack,
  onOpenPhoneme,
  onNavigate,
}: PathsViewProps) {
  const [previewId, setPreviewId] = useState<string>('th-voiceless');
  const previewPhoneme = PHONEME_BY_ID[previewId] ?? PHONEME_BY_ID['th-voiceless'];

  const activeTrack =
    STUDY_TRACKS.find((t) => t.id === progress.selectedTrackId) ?? STUDY_TRACKS[0];
  const activeTrackStats = computeTrackProgress(activeTrack, progress.masteredIds);
  const accuracy = getQuizAccuracy(progress.quizStats);

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-6 lg:col-span-7">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[var(--accent-primary)]">
              通用美式英语 · 44 音标互动图谱
            </p>
            <h1 className="font-display text-3xl font-semibold leading-[1.28] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[42px]">
              看得见舌头位置，
              <br />
              听得懂清浊发力，
              <br />
              零基础快学标准美音。
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
              告别抽象音标符号与死记中文谐音。每个音标都配有可动口腔剖面、正面唇形图、真实美音慢放示范和直白发力口诀，打开即练，进度自动保存在本地。
            </p>
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const nextId = getNextPhonemeInTrack(activeTrack, progress.masteredIds);
                  onOpenPhoneme(nextId);
                }}
                className="btn-primary flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-5 py-3 text-sm font-semibold"
              >
                {progress.masteredIds.length > 0 ? '继续当前关卡' : '开始 1 小时破冰'}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="cursor-pointer whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                浏览 44 音标总库
              </button>
            </div>

            {/* Quiet inline metrics strip (unboxed, zero pills) */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--text-muted)]">
              <div>
                <span className="font-data font-semibold text-[var(--text-primary)]">
                  {progress.masteredIds.length} / 44
                </span>{' '}
                已掌握音标
              </div>
              <div>
                <span className="font-data font-semibold text-[var(--text-primary)]">
                  {activeTrackStats.percent}%
                </span>{' '}
                当前路径进度
              </div>
              <div>
                <span className="font-data font-semibold text-[var(--text-primary)]">
                  {progress.quizStats.total > 0 ? `${accuracy}%` : '未测验'}
                </span>{' '}
                盲听正确率
              </div>
            </div>
          </div>
        </div>

        {/* Right Interactive Focal Anchor */}
        <div className="surface-card flex flex-col justify-between rounded-xl p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-ipa text-2xl font-semibold text-[var(--text-primary)]">
                {previewPhoneme.symbol}
              </span>
              <span className="text-sm text-[var(--text-muted)]">{previewPhoneme.nickname}</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenPhoneme(previewPhoneme.id)}
              className="cursor-pointer whitespace-nowrap text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              进入精学
            </button>
          </div>

          <VocalTractSVG
            pose={previewPhoneme.poseStart}
            voiced={previewPhoneme.voiced}
            airflow={previewPhoneme.airflow}
            showLabels
            showAirflow
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <p className="text-xs text-[var(--text-secondary)]">{previewPhoneme.muscleSummary}</p>
            <div className="flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1" role="tablist" aria-label="切换预览音标">
              {PREVIEW_IDS.map((id) => {
                const item = PHONEME_BY_ID[id];
                const active = id === previewId;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPreviewId(id)}
                    className={`font-ipa cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.symbol.replaceAll('/', '')}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3 Recommended Study Tracks */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              三条推荐速成路径
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              按“中国学习者最高频错误与最快见效”排序，选一条符合你当前时间的节奏开始。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {STUDY_TRACKS.map((track) => {
            const stats = computeTrackProgress(track, progress.masteredIds);
            const isSelected = track.id === progress.selectedTrackId;
            return (
              <div
                key={track.id}
                className={`surface-card flex flex-col justify-between rounded-xl p-6 transition-colors ${
                  isSelected ? 'border-[var(--accent-primary)]' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">{track.durationLabel}</p>
                      <h3 className="font-display mt-1 text-xl font-semibold text-[var(--text-primary)]">
                        {track.title}
                      </h3>
                    </div>
                    {isSelected && (
                      <span className="whitespace-nowrap text-xs font-semibold text-[var(--accent-primary)]">
                        当前选择
                      </span>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    {track.goal}
                  </p>

                  {/* Progress hairline */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>已完成</span>
                      <span className="font-data font-semibold text-[var(--text-primary)]">
                        {stats.completed} / {stats.total}（{stats.percent}%）
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>
                  </div>

                  {/* Stage outline */}
                  <ul className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
                    {track.stages.slice(0, 3).map((stage) => {
                      const stageDone = stage.phonemeIds.every((id) =>
                        progress.masteredIds.includes(id)
                      );
                      return (
                        <li
                          key={stage.id}
                          className="flex items-start gap-2 text-xs text-[var(--text-secondary)]"
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              stageDone ? 'text-[var(--accent-tense)]' : 'text-slate-300'
                            }`}
                          />
                          <span>
                            <strong className="font-semibold text-[var(--text-primary)]">
                              {stage.title}
                            </strong>{' '}
                            · {stage.estimate}
                          </span>
                        </li>
                      );
                    })}
                    {track.stages.length > 3 && (
                      <li className="pl-5 text-xs text-[var(--text-muted)]">
                        共 {track.stages.length} 个阶段，含全部 44 音标与复盘
                      </li>
                    )}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectTrack(track.id);
                    const nextId = getNextPhonemeInTrack(track, progress.masteredIds);
                    onOpenPhoneme(nextId);
                  }}
                  className={`mt-6 flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    isSelected
                      ? 'btn-primary'
                      : 'border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {isSelected ? '继续此路径' : '选择并开始'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Track Detailed Stage Map */}
      <section className="surface-card rounded-xl p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              当前路径关卡：{activeTrack.title}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {activeTrack.audience}
            </p>
          </div>
          <span className="font-data text-sm text-[var(--text-muted)]">
            {activeTrackStats.completed} / {activeTrackStats.total} 已掌握
          </span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {activeTrack.stages.map((stage) => (
            <div key={stage.id} className="grid grid-cols-1 gap-4 py-5 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {stage.title}
                </h3>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{stage.subtitle}</p>
              </div>

              <div className="flex flex-wrap gap-2 lg:col-span-7">
                {stage.phonemeIds.map((id) => {
                  const p = PHONEME_BY_ID[id];
                  if (!p) return null;
                  const mastered = progress.masteredIds.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenPhoneme(id)}
                      className={`group flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                        mastered
                          ? 'border-[#A7D7D2] bg-[var(--accent-tense-soft)] text-[var(--accent-tense)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]'
                      }`}
                    >
                      <span className="font-ipa text-base font-semibold">{p.symbol}</span>
                      <span className="text-xs text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                        {p.nickname}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Secondary training lab shortcuts */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('contrast')}
          className="surface-card flex cursor-pointer items-start gap-4 rounded-xl p-6 text-left transition-colors hover:border-[var(--accent-primary)]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            <Headphones className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              易混音对比与盲听测验
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              12 组最容易听错读混的音对（sheep/ship、think/sink、very/wary），叠加查看舌位差异并盲听过关。
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('checkup')}
          className="surface-card flex cursor-pointer items-start gap-4 rounded-xl p-6 text-left transition-colors hover:border-[var(--accent-primary)]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-voiced-soft)] text-[var(--accent-voiced)]">
            <Mic className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              发音体检与 AI 听音纠错
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              跟读短句和经典绕口令，录制对比双轨波形，让 AI 直接听出你的偏差并给出舌位唇形修正动作。
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
