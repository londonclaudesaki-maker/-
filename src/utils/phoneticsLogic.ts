import { PHONEMES, PHONEME_BY_ID } from '../data/phonemes';
import { STUDY_TRACKS, MINIMAL_PAIRS } from '../data/tracksAndPairs';
import type {
  CategoryFilter,
  EvaluationHistoryItem,
  PhonemeProfile,
  Point2D,
  QuizStats,
  StudyTrack,
  UserProgress,
  VocalTractPose,
} from '../types/phonetics';

export const PROGRESS_STORAGE_KEY = 'american_phonetic_lab_progress_v1';

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPoint(a: Point2D, b: Point2D, t: number): Point2D {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

export function interpolatePose(
  start: VocalTractPose,
  end: VocalTractPose | undefined,
  rawT: number
): VocalTractPose {
  const t = clamp01(rawT);
  if (!end || t === 0) return start;
  if (t === 1) return end;

  return {
    tip: lerpPoint(start.tip, end.tip, t),
    blade: lerpPoint(start.blade, end.blade, t),
    dorsum: lerpPoint(start.dorsum, end.dorsum, t),
    back: lerpPoint(start.back, end.back, t),
    root: lerpPoint(start.root, end.root, t),
    jawOpen: lerp(start.jawOpen, end.jawOpen, t),
    velumOpen: lerp(start.velumOpen, end.velumOpen, t),
    lipRound: lerp(start.lipRound, end.lipRound, t),
    lipProtrude: lerp(start.lipProtrude, end.lipProtrude, t),
    lipOpen: lerp(start.lipOpen, end.lipOpen, t),
    teethShow: lerp(start.teethShow, end.teethShow, t),
    labiodental: lerp(start.labiodental, end.labiodental, t),
    interdental: lerp(start.interdental, end.interdental, t),
    retroflexCurl: lerp(start.retroflexCurl, end.retroflexCurl, t),
  };
}

export function filterPhonemes(
  phonemes: PhonemeProfile[],
  filter: CategoryFilter,
  query = ''
): PhonemeProfile[] {
  const q = query.trim().toLowerCase();
  return phonemes.filter((p) => {
    const matchesCategory =
      filter === 'all' ||
      (filter === 'monophthong' && p.category === 'monophthong') ||
      (filter === 'r-colored' && p.category === 'r-colored') ||
      (filter === 'diphthong' && p.category === 'diphthong') ||
      (filter === 'consonant' &&
        p.category !== 'monophthong' &&
        p.category !== 'r-colored' &&
        p.category !== 'diphthong');

    if (!matchesCategory) return false;
    if (!q) return true;

    return (
      p.symbol.toLowerCase().includes(q) ||
      p.nameZh.toLowerCase().includes(q) ||
      p.nickname.toLowerCase().includes(q) ||
      p.categoryLabel.toLowerCase().includes(q) ||
      p.examples.some((e) => e.word.toLowerCase().includes(q) || e.meaning.includes(q))
    );
  });
}

export function getTrackPhonemeIds(track: StudyTrack): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const stage of track.stages) {
    for (const id of stage.phonemeIds) {
      if (!seen.has(id) && PHONEME_BY_ID[id]) {
        seen.add(id);
        ordered.push(id);
      }
    }
  }
  return ordered;
}

export function computeTrackProgress(
  track: StudyTrack,
  masteredIds: string[]
): { completed: number; total: number; percent: number } {
  const ids = getTrackPhonemeIds(track);
  const masteredSet = new Set(masteredIds);
  const completed = ids.filter((id) => masteredSet.has(id)).length;
  const total = ids.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, percent };
}

export function getNextPhonemeInTrack(
  track: StudyTrack,
  masteredIds: string[]
): string {
  const ids = getTrackPhonemeIds(track);
  const masteredSet = new Set(masteredIds);
  const unmastered = ids.find((id) => !masteredSet.has(id));
  return unmastered ?? ids[0] ?? 'i-long';
}

export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function recordQuizAnswer(
  stats: QuizStats,
  pairId: string,
  isCorrect: boolean
): QuizStats {
  const missed = new Set(stats.missedPairIds);
  if (!isCorrect) {
    missed.add(pairId);
  }
  return {
    total: stats.total + 1,
    correct: stats.correct + (isCorrect ? 1 : 0),
    missedPairIds: Array.from(missed),
  };
}

export function getQuizAccuracy(stats: QuizStats): number {
  if (stats.total <= 0) return 0;
  return Math.round((stats.correct / stats.total) * 100);
}

export function appendEvaluationHistory(
  history: EvaluationHistoryItem[],
  item: EvaluationHistoryItem,
  maxItems = 12
): EvaluationHistoryItem[] {
  return [item, ...history].slice(0, maxItems);
}

export function createDefaultProgress(): UserProgress {
  return {
    selectedTrackId: 'crash-1h',
    masteredIds: [],
    bookmarkedIds: [],
    lastPhonemeId: 'i-long',
    voice: 'Kore',
    quizStats: {
      total: 0,
      correct: 0,
      missedPairIds: [],
    },
    evaluationHistory: [],
  };
}

export function sanitizeProgress(raw: unknown): UserProgress {
  const base = createDefaultProgress();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const validTrackIds = new Set(STUDY_TRACKS.map((t) => t.id));
  const selectedTrackId =
    typeof obj.selectedTrackId === 'string' && validTrackIds.has(obj.selectedTrackId as StudyTrack['id'])
      ? (obj.selectedTrackId as StudyTrack['id'])
      : base.selectedTrackId;

  const validPhonemeIds = new Set(PHONEMES.map((p) => p.id));
  const masteredIds = Array.isArray(obj.masteredIds)
    ? Array.from(new Set(obj.masteredIds.filter((id): id is string => typeof id === 'string' && validPhonemeIds.has(id))))
    : [];

  const bookmarkedIds = Array.isArray(obj.bookmarkedIds)
    ? Array.from(new Set(obj.bookmarkedIds.filter((id): id is string => typeof id === 'string' && validPhonemeIds.has(id))))
    : [];

  const lastPhonemeId =
    typeof obj.lastPhonemeId === 'string' && validPhonemeIds.has(obj.lastPhonemeId)
      ? obj.lastPhonemeId
      : base.lastPhonemeId;

  const voice = obj.voice === 'Fenrir' ? 'Fenrir' : 'Kore';

  const validPairIds = new Set(MINIMAL_PAIRS.map((p) => p.id));
  const rawQuiz = (obj.quizStats ?? {}) as Record<string, unknown>;
  const quizStats: QuizStats = {
    total: typeof rawQuiz.total === 'number' && rawQuiz.total >= 0 ? Math.floor(rawQuiz.total) : 0,
    correct:
      typeof rawQuiz.correct === 'number' && rawQuiz.correct >= 0
        ? Math.min(Math.floor(rawQuiz.correct), typeof rawQuiz.total === 'number' ? Math.floor(rawQuiz.total) : 0)
        : 0,
    missedPairIds: Array.isArray(rawQuiz.missedPairIds)
      ? Array.from(new Set(rawQuiz.missedPairIds.filter((id): id is string => typeof id === 'string' && validPairIds.has(id))))
      : [],
  };

  const evaluationHistory = Array.isArray(obj.evaluationHistory)
    ? obj.evaluationHistory.slice(0, 12).filter(
        (item): item is EvaluationHistoryItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as EvaluationHistoryItem).id === 'string' &&
          typeof (item as EvaluationHistoryItem).targetText === 'string' &&
          Boolean((item as EvaluationHistoryItem).result)
      )
    : [];

  return {
    selectedTrackId,
    masteredIds,
    bookmarkedIds,
    lastPhonemeId,
    voice,
    quizStats,
    evaluationHistory,
  };
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function computeWaveformPeaks(samples: Float32Array, barCount = 48): number[] {
  if (!samples || samples.length === 0 || barCount <= 0) {
    return Array.from({ length: Math.max(0, barCount) }, () => 0.08);
  }
  const blockSize = Math.max(1, Math.floor(samples.length / barCount));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(samples[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}
