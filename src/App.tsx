import { useEffect, useState } from 'react';
import { CheckupView } from './components/CheckupView';
import { ContrastLabView } from './components/ContrastLabView';
import { LibraryView } from './components/LibraryView';
import { PathsView } from './components/PathsView';
import { TopBar } from './components/TopBar';
import { WorkbenchView } from './components/WorkbenchView';
import { PHONEME_BY_ID } from './data/phonemes';
import { STUDY_TRACKS } from './data/tracksAndPairs';
import type {
  AppView,
  EvaluationResult,
  StudyTrack,
  UserProgress,
  VoiceOption,
} from './types/phonetics';
import {
  appendEvaluationHistory,
  getNextPhonemeInTrack,
  loadProgress,
  recordQuizAnswer,
  saveProgress,
  toggleIdInList,
} from './utils/phoneticsLogic';

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'paths';
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  if (
    viewParam === 'paths' ||
    viewParam === 'library' ||
    viewParam === 'workbench' ||
    viewParam === 'contrast' ||
    viewParam === 'checkup'
  ) {
    return viewParam;
  }
  if (params.get('autostart') === '1') {
    return 'workbench';
  }
  return 'paths';
}

export default function App() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [currentView, setCurrentView] = useState<AppView>(() => getInitialView());
  const [activePhonemeId, setActivePhonemeId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const paramId = new URLSearchParams(window.location.search).get('phoneme');
      if (paramId && PHONEME_BY_ID[paramId]) return paramId;
    }
    return loadProgress().lastPhonemeId;
  });

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const navigate = (view: AppView) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openPhoneme = (phonemeId: string) => {
    if (!PHONEME_BY_ID[phonemeId]) return;
    setActivePhonemeId(phonemeId);
    setProgress((prev) => ({ ...prev, lastPhonemeId: phonemeId }));
    navigate('workbench');
  };

  const handlePrimaryAction = () => {
    const activeTrack =
      STUDY_TRACKS.find((t) => t.id === progress.selectedTrackId) ?? STUDY_TRACKS[0];
    const nextId = getNextPhonemeInTrack(activeTrack, progress.masteredIds);
    openPhoneme(nextId);
  };

  const handleSelectTrack = (trackId: StudyTrack['id']) => {
    setProgress((prev) => ({ ...prev, selectedTrackId: trackId }));
  };

  const handleToggleMastered = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      masteredIds: toggleIdInList(prev.masteredIds, id),
    }));
  };

  const handleToggleBookmarked = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedIds: toggleIdInList(prev.bookmarkedIds, id),
    }));
  };

  const handleChangeVoice = (voice: VoiceOption) => {
    setProgress((prev) => ({ ...prev, voice }));
  };

  const handleQuizAnswer = (pairId: string, isCorrect: boolean) => {
    setProgress((prev) => ({
      ...prev,
      quizStats: recordQuizAnswer(prev.quizStats, pairId, isCorrect),
    }));
  };

  const handleEvaluationSaved = (
    targetText: string,
    targetIpa: string,
    result: EvaluationResult
  ) => {
    const now = new Date();
    const timestamp = `${now.getMonth() + 1}月${now.getDate()}日 ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setProgress((prev) => ({
      ...prev,
      evaluationHistory: appendEvaluationHistory(prev.evaluationHistory, {
        id: `${Date.now()}`,
        timestamp,
        targetText,
        targetIpa,
        result,
      }),
    }));
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopBar
        currentView={currentView}
        hasStarted={progress.masteredIds.length > 0}
        onNavigate={navigate}
        onPrimaryAction={handlePrimaryAction}
      />

      <main>
        {currentView === 'paths' && (
          <PathsView
            progress={progress}
            onSelectTrack={handleSelectTrack}
            onOpenPhoneme={openPhoneme}
            onNavigate={navigate}
          />
        )}

        {currentView === 'library' && (
          <LibraryView progress={progress} onOpenPhoneme={openPhoneme} />
        )}

        {currentView === 'workbench' && (
          <WorkbenchView
            phonemeId={activePhonemeId}
            progress={progress}
            onSelectPhoneme={openPhoneme}
            onToggleMastered={handleToggleMastered}
            onToggleBookmarked={handleToggleBookmarked}
            onChangeVoice={handleChangeVoice}
            onBackToLibrary={() => navigate('library')}
            onEvaluationSaved={handleEvaluationSaved}
          />
        )}

        {currentView === 'contrast' && (
          <ContrastLabView
            progress={progress}
            onQuizAnswer={handleQuizAnswer}
            onOpenPhoneme={openPhoneme}
          />
        )}

        {currentView === 'checkup' && (
          <CheckupView
            progress={progress}
            onChangeVoice={handleChangeVoice}
            onEvaluationSaved={handleEvaluationSaved}
            onOpenPhoneme={openPhoneme}
          />
        )}
      </main>

      <footer className="mt-14 border-t border-[var(--border-hairline)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--text-muted)] sm:px-6 lg:px-8">
          <p>舌尖美音 · 通用美式英语（GA）44 音标互动速成实验室</p>
          <p>学习进度与测验记录仅保存在当前浏览器本地</p>
        </div>
      </footer>
    </div>
  );
}
