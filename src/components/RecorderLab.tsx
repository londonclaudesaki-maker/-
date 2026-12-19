import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { EvaluationResult, VoiceOption } from '../types/phonetics';
import {
  decodeBlobPeaks,
  fetchTtsBlob,
  playBlobUrl,
  playSequence,
  stopAllAudio,
} from '../utils/audioPlayer';

interface RecorderLabProps {
  targetText: string;
  targetIpa: string;
  phonemeFocus?: string;
  ttsText?: string;
  ttsStyle?: string;
  voice: VoiceOption;
  onEvaluated?: (result: EvaluationResult) => void;
}

const MAX_RECORD_MS = 10000;

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) reject(new Error('无法读取录音数据'));
      else resolve(base64);
    };
    reader.onerror = () => reject(new Error('读取录音失败'));
    reader.readAsDataURL(blob);
  });
}

function WaveformBars({
  peaks,
  color,
  active,
  label,
}: {
  peaks: number[];
  color: string;
  active: boolean;
  label: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>{label}</span>
        {active && <span className="font-medium text-[var(--accent-primary)]">播放中</span>}
      </div>
      <div className="flex h-12 items-center gap-[3px] rounded-lg bg-[var(--surface-subtle)] px-3 py-2">
        {peaks.map((amp, idx) => (
          <div
            key={idx}
            className="flex-1 rounded-full transition-opacity duration-150"
            style={{
              height: `${Math.max(12, Math.round(amp * 100))}%`,
              backgroundColor: color,
              opacity: active ? 0.95 : 0.72,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function RecorderLab({
  targetText,
  targetIpa,
  phonemeFocus,
  ttsText,
  ttsStyle,
  voice,
  onEvaluated,
}: RecorderLabProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>(Array.from({ length: 32 }, () => 0.1));
  const [userBlob, setUserBlob] = useState<Blob | null>(null);
  const [userUrl, setUserUrl] = useState<string | null>(null);
  const [userPeaks, setUserPeaks] = useState<number[]>([]);
  const [refUrl, setRefUrl] = useState<string | null>(null);
  const [refPeaks, setRefPeaks] = useState<number[]>([]);
  const [playingTrack, setPlayingTrack] = useState<'none' | 'ref' | 'user' | 'ab'>('none');
  const [abStep, setAbStep] = useState<number>(-1);
  const [evaluating, setEvaluating] = useState(false);
  const [loadingRef, setLoadingRef] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResult | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const userUrlRef = useRef<string | null>(null);

  const cleanupRecordingResources = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  // Reset recorded audio when target changes
  useEffect(() => {
    stopAllAudio();
    setPlayingTrack('none');
    setAbStep(-1);
    setResult(null);
    setErrorMsg(null);
    setUserBlob(null);
    setUserPeaks([]);
    setRefUrl(null);
    setRefPeaks([]);
    if (userUrlRef.current) {
      URL.revokeObjectURL(userUrlRef.current);
      userUrlRef.current = null;
    }
    setUserUrl(null);
  }, [targetText, voice]);

  useEffect(() => {
    return () => {
      cleanupRecordingResources();
      if (userUrlRef.current) {
        URL.revokeObjectURL(userUrlRef.current);
      }
    };
  }, []);

  const ensureReferenceAudio = async (): Promise<{ url: string; peaks: number[] } | null> => {
    if (refUrl && refPeaks.length > 0) {
      return { url: refUrl, peaks: refPeaks };
    }
    setLoadingRef(true);
    try {
      const { url, blob } = await fetchTtsBlob(ttsText ?? targetText, voice, ttsStyle);
      const peaks = await decodeBlobPeaks(blob, 40);
      setRefUrl(url);
      setRefPeaks(peaks);
      return { url, peaks };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '无法加载标准参考音，请重试。');
      return null;
    } finally {
      setLoadingRef(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    cleanupRecordingResources();
  };

  const startRecording = async () => {
    stopAllAudio();
    setErrorMsg(null);
    setResult(null);
    setPlayingTrack('none');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('当前浏览器不支持麦克风录音，请使用新版 Chrome、Edge 或 Safari 访问。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const type = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size < 250) {
          setErrorMsg('录音时间过短，请点击开始后清晰朗读一遍再停止。');
          return;
        }
        if (userUrlRef.current) {
          URL.revokeObjectURL(userUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        userUrlRef.current = url;
        setUserBlob(blob);
        setUserUrl(url);
        const peaks = await decodeBlobPeaks(blob, 40);
        setUserPeaks(peaks);
        // Preload reference waveform quietly for visual A/B comparison
        void ensureReferenceAudio();
      };

      // Live volume bars via Web Audio API
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const sample = () => {
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;
          const level = Math.max(0.08, Math.min(1, avg / 140));
          setLiveLevels((prev) => [...prev.slice(1), level]);
          rafRef.current = requestAnimationFrame(sample);
        };
        rafRef.current = requestAnimationFrame(sample);
      }

      const startTime = Date.now();
      setElapsedMs(0);
      setRecording(true);
      recorder.start();

      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTime;
        setElapsedMs(elapsed);
        if (elapsed >= MAX_RECORD_MS) {
          stopRecording();
        }
      }, 100);
    } catch (err) {
      cleanupRecordingResources();
      setRecording(false);
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setErrorMsg('未获得麦克风权限。请在浏览器地址栏允许麦克风访问后再试。');
      } else {
        setErrorMsg('无法启动麦克风，请确认设备已连接且未被其他程序占用。');
      }
    }
  };

  const handlePlayUser = () => {
    if (!userUrl) return;
    setErrorMsg(null);
    setPlayingTrack('user');
    void playBlobUrl(
      userUrl,
      1.0,
      () => setPlayingTrack('none'),
      (msg) => {
        setPlayingTrack('none');
        setErrorMsg(msg);
      }
    );
  };

  const handlePlayRef = async () => {
    setErrorMsg(null);
    const ref = await ensureReferenceAudio();
    if (!ref) return;
    setPlayingTrack('ref');
    void playBlobUrl(
      ref.url,
      1.0,
      () => setPlayingTrack('none'),
      (msg) => {
        setPlayingTrack('none');
        setErrorMsg(msg);
      }
    );
  };

  const handlePlayAB = async () => {
    if (!userUrl) return;
    setErrorMsg(null);
    const ref = await ensureReferenceAudio();
    if (!ref) return;
    setPlayingTrack('ab');
    await playSequence(
      [ref.url, userUrl],
      1.0,
      360,
      (idx) => setAbStep(idx),
      () => {
        setPlayingTrack('none');
        setAbStep(-1);
      }
    );
  };

  const handleEvaluate = async () => {
    if (!userBlob) return;
    setErrorMsg(null);
    setEvaluating(true);
    try {
      const audioBase64 = await blobToBase64(userBlob);
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: userBlob.type || 'audio/webm',
          targetText,
          targetIpa,
          phonemeFocus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'AI 听音分析暂时失败，请稍后重试。');
      }
      setResult(data as EvaluationResult);
      onEvaluated?.(data as EvaluationResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '分析请求失败，请检查网络后重试。');
    } finally {
      setEvaluating(false);
    }
  };

  const secondsText = (elapsedMs / 1000).toFixed(1);

  return (
    <div className="surface-card rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
            跟读录音对比与 AI 听音诊断
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            目标：<span className="font-semibold text-[var(--text-primary)]">{targetText}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-ipa">{targetIpa}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>录音仅在主动提交诊断时单次发送，不留存云端</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={evaluating}
              className="btn-primary flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold"
            >
              <Mic className="h-4 w-4" />
              {userUrl ? '重新录音' : '开始录音跟读'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-voiced)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              停止录音 <span className="font-data">{secondsText}s</span>
            </button>
          )}
        </div>
      </div>

      {/* Live recording visualizer */}
      {recording && (
        <div className="mt-4 rounded-lg bg-[var(--accent-voiced-soft)] px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--accent-voiced)]">
            <span className="font-semibold">正在录音，请对着麦克风清晰朗读 “{targetText}”</span>
            <span className="font-data">最长 10.0s · 当前 {secondsText}s</span>
          </div>
          <div className="flex h-10 items-center gap-1">
            {liveLevels.map((lvl, i) => (
              <div
                key={i}
                className="flex-1 rounded-full bg-[var(--accent-voiced)] transition-all duration-75"
                style={{ height: `${Math.round(lvl * 100)}%`, opacity: 0.78 }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Dual-track waveform comparison after recording */}
      {!recording && userUrl && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <WaveformBars
              peaks={refPeaks.length > 0 ? refPeaks : Array.from({ length: 40 }, () => 0.14)}
              color="#0B6E99"
              active={playingTrack === 'ref' || (playingTrack === 'ab' && abStep === 0)}
              label={loadingRef ? '标准美音加载中...' : '标准美音参考轨'}
            />
            <WaveformBars
              peaks={userPeaks.length > 0 ? userPeaks : Array.from({ length: 40 }, () => 0.14)}
              color="#C84B31"
              active={playingTrack === 'user' || (playingTrack === 'ab' && abStep === 1)}
              label="我的录音波形"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePlayRef}
              disabled={loadingRef}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" />
              听标准音
            </button>

            <button
              type="button"
              onClick={handlePlayUser}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Play className="h-4 w-4 text-[var(--accent-voiced)]" />
              听我的录音
            </button>

            <button
              type="button"
              onClick={handlePlayAB}
              disabled={loadingRef}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <RotateCcw className="h-4 w-4 text-[var(--accent-tense)]" />
              标准 + 我的连播对比
            </button>

            <button
              type="button"
              onClick={handleEvaluate}
              disabled={evaluating}
              className="btn-primary ml-auto flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold"
            >
              {evaluating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在听音分析...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  AI 听音纠错
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Quiet empty prompt */}
      {!recording && !userUrl && !errorMsg && (
        <p className="mt-4 text-sm text-[var(--text-muted)]">
          先点击上方播放听一遍标准美音，再按「开始录音跟读」录下你的发音（最多 10 秒）。完成后可双轨对比回放，并请求 AI 给出舌位与肌肉发力建议。
        </p>
      )}

      {/* Error banner */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2C7BD] bg-[var(--accent-voiced-soft)] px-4 py-3 text-sm text-[var(--accent-voiced)]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          {userUrl && !evaluating && (
            <button
              type="button"
              onClick={handleEvaluate}
              className="cursor-pointer whitespace-nowrap text-xs font-semibold underline"
            >
              重试诊断
            </button>
          )}
        </div>
      )}

      {/* AI Diagnostic Report Card */}
      {result && (
        <div className="mt-5 border-t border-[var(--border-hairline)] pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="text-xs text-[var(--text-muted)]">AI 听音诊断报告</p>
              <h4 className="font-display mt-0.5 text-lg font-semibold text-[var(--text-primary)]">
                {result.verdict}
              </h4>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`font-data text-3xl font-semibold ${
                  result.score >= 82
                    ? 'text-[var(--accent-tense)]'
                    : result.score >= 60
                      ? 'text-[var(--accent-nasal)]'
                      : 'text-[var(--accent-voiced)]'
                }`}
              >
                {result.score}
              </span>
              <span className="font-data text-sm text-[var(--text-muted)]">/ 100</span>
            </div>
          </div>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            听感识别：<span className="font-semibold text-[var(--text-primary)]">{result.heardAs}</span>
          </p>

          {result.strengths.length > 0 && (
            <div className="mt-3 space-y-1">
              {result.strengths.map((s, idx) => (
                <p key={idx} className="flex items-start gap-2 text-sm text-[var(--accent-tense)]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{s}</span>
                </p>
              ))}
            </div>
          )}

          {result.adjustments.length > 0 && (
            <div className="mt-4 divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
              {result.adjustments.map((adj, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-1.5 py-3 sm:grid-cols-12 sm:gap-4">
                  <div className="text-sm font-semibold text-[var(--text-primary)] sm:col-span-2">
                    {adj.part}
                  </div>
                  <div className="text-sm text-[var(--text-muted)] sm:col-span-4">{adj.issue}</div>
                  <div className="text-sm text-[var(--text-primary)] sm:col-span-6">
                    动作调整：{adj.action}
                  </div>
                </div>
              ))}
            </div>
          )}

          {result.nextTip && (
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              记住这句口诀：<span className="font-semibold text-[var(--accent-primary)]">{result.nextTip}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
