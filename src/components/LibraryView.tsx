import { Bookmark, CheckCircle2, Search, Volume2, Waves } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PHONEMES } from '../data/phonemes';
import type { CategoryFilter, UserProgress } from '../types/phonetics';
import { filterPhonemes } from '../utils/phoneticsLogic';
import { VowelQuadrilateral } from './VowelQuadrilateral';

interface LibraryViewProps {
  progress: UserProgress;
  onOpenPhoneme: (phonemeId: string) => void;
}

const FILTER_TABS: { id: CategoryFilter; label: string; count: number }[] = [
  { id: 'all', label: '全部音标', count: 44 },
  { id: 'monophthong', label: '单元音', count: 12 },
  { id: 'r-colored', label: 'R 化元音', count: 2 },
  { id: 'diphthong', label: '双元音', count: 5 },
  { id: 'consonant', label: '辅音', count: 25 },
];

export function LibraryView({ progress, onOpenPhoneme }: LibraryViewProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [showChart, setShowChart] = useState(true);

  const filtered = useMemo(() => filterPhonemes(PHONEMES, filter, query), [filter, query]);
  const vowels = useMemo(
    () =>
      PHONEMES.filter(
        (p) =>
          p.category === 'monophthong' ||
          p.category === 'r-colored' ||
          p.category === 'diphthong'
      ),
    []
  );

  const masteredSet = useMemo(() => new Set(progress.masteredIds), [progress.masteredIds]);
  const bookmarkedSet = useMemo(() => new Set(progress.bookmarkedIds), [progress.bookmarkedIds]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            通用美式 44 音标总库
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            12 单元音 · 2 R 化元音 · 5 双元音 · 25 辅音（含美式闪音 /ɾ/）。点击任意卡片进入双视角口腔工作台。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowChart((v) => !v)}
          className="cursor-pointer whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
        >
          {showChart ? '隐藏元音舌位图' : '显示元音舌位图'}
        </button>
      </div>

      {/* Interactive Vowel Quadrilateral */}
      {showChart && (
        <VowelQuadrilateral
          vowels={vowels}
          selectedId={progress.lastPhonemeId}
          masteredIds={progress.masteredIds}
          onSelect={onOpenPhoneme}
        />
      )}

      {/* Filter bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1"
          role="tablist"
          aria-label="按音类筛选"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--accent-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label} <span className="font-data opacity-70">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索音标、昵称或例词（如 sheep）"
            aria-label="搜索音标"
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Results count */}
      <p className="text-xs text-[var(--text-muted)]">
        当前显示 <span className="font-data font-semibold text-[var(--text-primary)]">{filtered.length}</span> 个音标
        {progress.masteredIds.length > 0 && (
          <>
            <span className="mx-2" aria-hidden="true">·</span>
            已掌握 <span className="font-data font-semibold text-[var(--accent-tense)]">{progress.masteredIds.length}</span> / 44
          </>
        )}
      </p>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-xl p-10 text-center">
          <p className="text-sm text-[var(--text-muted)]">没有找到匹配的音标，试试清空搜索词或切换分类。</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
            className="mt-3 cursor-pointer text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            显示全部 44 个音标
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => {
            const mastered = masteredSet.has(p.id);
            const bookmarked = bookmarkedSet.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenPhoneme(p.id)}
                className="surface-card group flex cursor-pointer flex-col justify-between rounded-xl p-4 text-left transition-colors hover:border-[var(--accent-primary)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-ipa text-3xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                      {p.symbol}
                    </span>
                    <div className="flex items-center gap-1.5 pt-1">
                      {bookmarked && (
                        <Bookmark className="h-4 w-4 fill-[var(--accent-nasal)] text-[var(--accent-nasal)]" aria-label="已收藏" />
                      )}
                      {mastered && (
                        <CheckCircle2 className="h-4 w-4 text-[var(--accent-tense)]" aria-label="已掌握" />
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{p.nickname}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {p.categoryLabel} · {p.durationLabel}
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {p.muscleSummary}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    {p.examples[0]?.word}
                  </span>
                  <span
                    className={`flex items-center gap-1 ${
                      p.nasal
                        ? 'text-[var(--accent-nasal)]'
                        : p.voiced
                          ? 'text-[var(--accent-voiced)]'
                          : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {p.voiced ? (
                      <Waves className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    {p.nasal ? '鼻音' : p.voiced ? '浊音' : '清音'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
