import test from 'node:test';
import assert from 'node:assert/strict';
import { PHONEMES, PHONEME_BY_ID } from '../data/phonemes';
import { MINIMAL_PAIRS, STUDY_TRACKS } from '../data/tracksAndPairs';
import {
  computeTrackProgress,
  computeWaveformPeaks,
  filterPhonemes,
  getNextPhonemeInTrack,
  getQuizAccuracy,
  getTrackPhonemeIds,
  interpolatePose,
  recordQuizAnswer,
  sanitizeProgress,
  toggleIdInList,
} from './phoneticsLogic';

test('dataset contains exactly 44 unique General American phonemes matching plan breakdown', () => {
  assert.equal(PHONEMES.length, 44);
  const uniqueIds = new Set(PHONEMES.map((p) => p.id));
  assert.equal(uniqueIds.size, 44);

  const monophthongs = PHONEMES.filter((p) => p.category === 'monophthong');
  const rColored = PHONEMES.filter((p) => p.category === 'r-colored');
  const diphthongs = PHONEMES.filter((p) => p.category === 'diphthong');
  const consonants = PHONEMES.filter(
    (p) => p.category !== 'monophthong' && p.category !== 'r-colored' && p.category !== 'diphthong'
  );

  assert.equal(monophthongs.length, 12);
  assert.equal(rColored.length, 2);
  assert.equal(diphthongs.length, 5);
  assert.equal(consonants.length, 25);
});

test('all study tracks and minimal pairs reference valid phoneme IDs', () => {
  const crash = STUDY_TRACKS.find((t) => t.id === 'crash-1h');
  const breakthrough = STUDY_TRACKS.find((t) => t.id === 'breakthrough-3d');
  const mastery = STUDY_TRACKS.find((t) => t.id === 'mastery-7d');
  assert.ok(crash && breakthrough && mastery);

  assert.equal(getTrackPhonemeIds(crash).length, 12);
  assert.equal(getTrackPhonemeIds(breakthrough).length, 30);
  assert.equal(getTrackPhonemeIds(mastery).length, 44);

  for (const pair of MINIMAL_PAIRS) {
    assert.ok(PHONEME_BY_ID[pair.phonemeAId], `Missing A phoneme: ${pair.phonemeAId}`);
    assert.ok(PHONEME_BY_ID[pair.phonemeBId], `Missing B phoneme: ${pair.phonemeBId}`);
    assert.ok(pair.words.length >= 4);
  }
});

test('interpolatePose clamps and linearly blends start and end poses', () => {
  const diphthong = PHONEME_BY_ID['ai'];
  assert.ok(diphthong.poseEnd);

  const startPose = interpolatePose(diphthong.poseStart, diphthong.poseEnd, -0.5);
  assert.equal(startPose.jawOpen, diphthong.poseStart.jawOpen);

  const endPose = interpolatePose(diphthong.poseStart, diphthong.poseEnd, 2.0);
  assert.equal(endPose.jawOpen, diphthong.poseEnd.jawOpen);

  const midPose = interpolatePose(diphthong.poseStart, diphthong.poseEnd, 0.5);
  const expectedJaw = (diphthong.poseStart.jawOpen + diphthong.poseEnd.jawOpen) / 2;
  assert.ok(Math.abs(midPose.jawOpen - expectedJaw) < 0.0001);
});

test('filterPhonemes supports category and keyword search', () => {
  assert.equal(filterPhonemes(PHONEMES, 'all').length, 44);
  assert.equal(filterPhonemes(PHONEMES, 'diphthong').length, 5);
  assert.equal(filterPhonemes(PHONEMES, 'consonant').length, 25);

  const sheepMatches = filterPhonemes(PHONEMES, 'all', 'sheep');
  assert.ok(sheepMatches.some((p) => p.id === 'i-long'));
  assert.ok(sheepMatches.some((p) => p.id === 'sh'));
});

test('track progress, next phoneme, mastery toggle, and quiz stats work deterministically', () => {
  const crash = STUDY_TRACKS[0];
  const initial = computeTrackProgress(crash, []);
  assert.equal(initial.completed, 0);
  assert.equal(initial.total, 12);
  assert.equal(initial.percent, 0);

  const list1 = toggleIdInList([], 'i-long');
  assert.deepEqual(list1, ['i-long']);
  assert.equal(getNextPhonemeInTrack(crash, list1), 'i-short');
  assert.equal(computeTrackProgress(crash, list1).completed, 1);

  const list2 = toggleIdInList(list1, 'i-long');
  assert.deepEqual(list2, []);

  let stats = { total: 0, correct: 0, missedPairIds: [] as string[] };
  stats = recordQuizAnswer(stats, 'i-long-vs-short', true);
  stats = recordQuizAnswer(stats, 'th-vs-s', false);
  assert.equal(stats.total, 2);
  assert.equal(stats.correct, 1);
  assert.equal(getQuizAccuracy(stats), 50);
  assert.deepEqual(stats.missedPairIds, ['th-vs-s']);
});

test('sanitizeProgress strips invalid IDs and preserves valid data', () => {
  const clean = sanitizeProgress({
    selectedTrackId: 'unknown',
    masteredIds: ['i-long', 'fake-id', 'i-long'],
    bookmarkedIds: ['th-voiceless'],
    lastPhonemeId: 'bad',
    voice: 'Fenrir',
    quizStats: { total: 3, correct: 5, missedPairIds: ['th-vs-s', 'nope'] },
  });
  assert.equal(clean.selectedTrackId, 'crash-1h');
  assert.deepEqual(clean.masteredIds, ['i-long']);
  assert.deepEqual(clean.bookmarkedIds, ['th-voiceless']);
  assert.equal(clean.lastPhonemeId, 'i-long');
  assert.equal(clean.voice, 'Fenrir');
  assert.equal(clean.quizStats.correct, 3);
  assert.deepEqual(clean.quizStats.missedPairIds, ['th-vs-s']);
});

test('computeWaveformPeaks normalizes amplitudes cleanly', () => {
  const samples = new Float32Array([0, 0.2, -0.5, 0.1, 0, -1.0, 0.3, 0.1]);
  const peaks = computeWaveformPeaks(samples, 4);
  assert.equal(peaks.length, 4);
  assert.equal(peaks[2], 1);
  assert.ok(peaks.every((p) => p >= 0.08 && p <= 1));
});
