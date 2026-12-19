export type PhonemeCategory =
  | 'monophthong'
  | 'r-colored'
  | 'diphthong'
  | 'plosive'
  | 'fricative'
  | 'affricate'
  | 'nasal'
  | 'liquid'
  | 'glide'
  | 'flap';

export type CategoryFilter =
  | 'all'
  | 'monophthong'
  | 'r-colored'
  | 'diphthong'
  | 'consonant';

export type AirflowType =
  | 'oral-vowel'
  | 'oral-stop'
  | 'oral-fricative'
  | 'oral-lateral'
  | 'nasal'
  | 'retroflex';

export type Point2D = [number, number];

export interface VocalTractPose {
  // Tongue curve control points in 360x280 sagittal space (facing left)
  tip: Point2D;
  blade: Point2D;
  dorsum: Point2D;
  back: Point2D;
  root: Point2D;
  // 0 = nearly closed, 1 = wide open
  jawOpen: number;
  // 0 = sealed against pharynx wall (oral), 1 = dropped open (nasal)
  velumOpen: number;
  // 0 = spread/flat (like /iː/), 1 = tightly rounded (like /uː/, /w/)
  lipRound: number;
  // 0 = relaxed/neutral, 1 = pushed forward (like /ʃ/, /uː/)
  lipProtrude: number;
  // 0 = closed lips (/p, b, m/), 1 = wide vertical opening (/ɑː, æ/)
  lipOpen: number;
  // 0 = no teeth visible, 1 = clearly visible front teeth
  teethShow: number;
  // 0 = neutral, 1 = lower lip touches upper teeth (/f, v/)
  labiodental: number;
  // 0 = retracted, 1 = tongue tip peeks between upper and lower teeth (/θ, ð/)
  interdental: number;
  // 0 = neutral, 1 = tongue tip curls up and back (/r, ɝ, ɚ/)
  retroflexCurl: number;
}

export interface ExampleWord {
  word: string;
  ipa: string;
  meaning: string;
  highlight: string;
  ttsText: string;
}

export interface PhonemeProfile {
  id: string;
  symbol: string;
  nameZh: string;
  nickname: string;
  category: PhonemeCategory;
  categoryLabel: string;
  voiced: boolean;
  tense: boolean;
  nasal: boolean;
  airflow: AirflowType;
  tier: 1 | 2 | 3; // 1 = 1-hour crash, 2 = 3-day core, 3 = full 7-day mastery
  durationLabel: string;
  // Pose at start/hold (monophthongs & consonants use poseStart)
  poseStart: VocalTractPose;
  // Optional target pose for diphthongs and dynamic consonants
  poseEnd?: VocalTractPose;
  // Coordinates on interactive GA vowel quadrilateral (0..1 front-back, 0..1 high-low)
  vowelChart?: {
    x: number;
    y: number;
    endX?: number;
    endY?: number;
    rounded?: boolean;
  };
  // Pedagogical scripts
  ttsPrompt: string;
  ttsStyle: string;
  throatCheck: string;
  steps: string[]; // 3 concise muscle steps
  muscleSummary: string;
  pitfall: string;
  mnemonic: string;
  examples: ExampleWord[];
  relatedIds: string[];
}

export interface StudyStage {
  id: string;
  title: string;
  subtitle: string;
  estimate: string;
  phonemeIds: string[];
  recommendedPairId?: string;
}

export interface StudyTrack {
  id: 'crash-1h' | 'breakthrough-3d' | 'mastery-7d';
  title: string;
  durationLabel: string;
  audience: string;
  goal: string;
  stages: StudyStage[];
}

export interface MinimalPairWord {
  wordA: string;
  ipaA: string;
  meaningA: string;
  wordB: string;
  ipaB: string;
  meaningB: string;
}

export interface MinimalPairGroup {
  id: string;
  title: string;
  phonemeAId: string;
  phonemeBId: string;
  painPoint: string;
  diffDimensions: {
    dimension: string;
    detailA: string;
    detailB: string;
  }[];
  quickRule: string;
  words: MinimalPairWord[];
}

export interface CheckupChallenge {
  id: string;
  kind: 'word' | 'phrase' | 'twister';
  title: string;
  text: string;
  ipa: string;
  focusPhonemeIds: string[];
  tip: string;
}

export interface EvaluationAdjustment {
  part: string;
  issue: string;
  action: string;
}

export interface EvaluationResult {
  score: number;
  verdict: string;
  heardAs: string;
  audioDetected: boolean;
  strengths: string[];
  adjustments: EvaluationAdjustment[];
  nextTip: string;
}

export interface EvaluationHistoryItem {
  id: string;
  timestamp: string;
  targetText: string;
  targetIpa: string;
  result: EvaluationResult;
}

export type VoiceOption = 'Kore' | 'Fenrir';

export interface QuizStats {
  total: number;
  correct: number;
  missedPairIds: string[];
}

export interface UserProgress {
  selectedTrackId: StudyTrack['id'];
  masteredIds: string[];
  bookmarkedIds: string[];
  lastPhonemeId: string;
  voice: VoiceOption;
  quizStats: QuizStats;
  evaluationHistory: EvaluationHistoryItem[];
}

export type AppView = 'paths' | 'library' | 'workbench' | 'contrast' | 'checkup';
