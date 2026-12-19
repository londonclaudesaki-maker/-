import type { VoiceOption } from '../types/phonetics';

const blobUrlCache = new Map<string, string>();
const blobCache = new Map<string, Blob>();
let currentAudio: HTMLAudioElement | null = null;
let currentRaf: number | null = null;

export interface PlayOptions {
  text: string;
  voice: VoiceOption;
  style?: string;
  rate?: number;
  loop?: boolean;
  onProgress?: (t: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function stopAllAudio(): void {
  if (currentRaf !== null) {
    cancelAnimationFrame(currentRaf);
    currentRaf = null;
  }
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

export async function fetchTtsBlob(
  text: string,
  voice: VoiceOption,
  style?: string,
  signal?: AbortSignal
): Promise<{ url: string; blob: Blob }> {
  const key = `${voice}|${style ?? ''}|${text}`;
  const cachedUrl = blobUrlCache.get(key);
  const cachedBlob = blobCache.get(key);
  if (cachedUrl && cachedBlob) {
    return { url: cachedUrl, blob: cachedBlob };
  }

  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, style }),
    signal,
  });

  if (!res.ok) {
    let message = '未能获取标准美音，请稍后重试。';
    try {
      const errBody = await res.json();
      if (errBody && typeof errBody.error === 'string') {
        message = errBody.error;
      }
    } catch {
      // Keep default message
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  if (blob.size < 44) {
    throw new Error('音频数据不完整，请重试。');
  }
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(key, url);
  blobCache.set(key, blob);
  return { url, blob };
}

export async function playTts(options: PlayOptions): Promise<() => void> {
  stopAllAudio();
  const controller = new AbortController();
  let cancelled = false;

  const { text, voice, style, rate = 1.0, loop = false, onProgress, onStart, onEnd, onError } = options;

  try {
    const { url } = await fetchTtsBlob(text, voice, style, controller.signal);
    if (cancelled) return () => {};

    const audio = new Audio(url);
    audio.playbackRate = rate;
    audio.loop = loop;
    currentAudio = audio;

    const tick = () => {
      if (cancelled || currentAudio !== audio) return;
      if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
        onProgress?.(Math.min(1, audio.currentTime / audio.duration));
      }
      if (!audio.paused && !audio.ended) {
        currentRaf = requestAnimationFrame(tick);
      }
    };

    audio.onended = () => {
      if (currentRaf !== null) {
        cancelAnimationFrame(currentRaf);
        currentRaf = null;
      }
      if (currentAudio === audio) {
        currentAudio = null;
      }
      onProgress?.(1);
      onEnd?.();
    };

    audio.onerror = () => {
      if (currentAudio === audio) {
        currentAudio = null;
      }
      onError?.('浏览器无法播放该音频，请重试。');
    };

    onStart?.();
    await audio.play();
    currentRaf = requestAnimationFrame(tick);
  } catch (err) {
    if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) {
      return () => {};
    }
    const msg = err instanceof Error ? err.message : '音频加载失败，请重试。';
    onError?.(msg);
  }

  return () => {
    cancelled = true;
    controller.abort();
    stopAllAudio();
  };
}

export async function playBlobUrl(
  url: string,
  rate = 1.0,
  onEnd?: () => void,
  onError?: (msg: string) => void
): Promise<void> {
  stopAllAudio();
  const audio = new Audio(url);
  audio.playbackRate = rate;
  currentAudio = audio;
  audio.onended = () => {
    if (currentAudio === audio) currentAudio = null;
    onEnd?.();
  };
  audio.onerror = () => {
    if (currentAudio === audio) currentAudio = null;
    onError?.('回放失败，请重新录制。');
  };
  try {
    await audio.play();
  } catch {
    onError?.('浏览器阻止了音频播放，请再次点击播放。');
  }
}

export async function playSequence(
  urls: string[],
  rate = 1.0,
  pauseMs = 260,
  onStep?: (index: number) => void,
  onDone?: () => void
): Promise<void> {
  stopAllAudio();
  for (let i = 0; i < urls.length; i++) {
    onStep?.(i);
    await new Promise<void>((resolve) => {
      const audio = new Audio(urls[i]);
      audio.playbackRate = rate;
      currentAudio = audio;
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.play().catch(() => resolve());
    });
    if (i < urls.length - 1) {
      await new Promise((r) => setTimeout(r, pauseMs));
    }
  }
  currentAudio = null;
  onDone?.();
}

export async function decodeBlobPeaks(blob: Blob, barCount = 48): Promise<number[]> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return Array.from({ length: barCount }, () => 0.15);
    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const channel = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / barCount));
    const peaks: number[] = [];
    let maxPeak = 0.001;
    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      let peak = 0;
      for (let j = start; j < end; j++) {
        const v = Math.abs(channel[j]);
        if (v > peak) peak = v;
      }
      peaks.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }
    await ctx.close();
    return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
  } catch {
    return Array.from({ length: barCount }, () => 0.12);
  }
}
