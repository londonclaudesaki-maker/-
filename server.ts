import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared Gemini client for multimodal pronunciation evaluation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const ALLOWED_VOICES = new Set(['Kore', 'Fenrir', 'Puck', 'Charon', 'Zephyr']);
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/x-wav',
  'audio/mp3',
]);
const MAX_TTS_TEXT_LEN = 240;
const MAX_AUDIO_BYTES = 6 * 1024 * 1024;
const MAX_MEMORY_CACHE_ENTRIES = 260;

const ttsMemoryCache = new Map<string, Buffer>();
const TTS_CACHE_DIR = path.resolve(process.cwd(), '.tts-cache');

function ensureCacheDir(): void {
  try {
    if (!fs.existsSync(TTS_CACHE_DIR)) {
      fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
    }
  } catch {
    // Fallback gracefully to in-memory cache only
  }
}

function getCacheFilePath(cacheKey: string): string | null {
  if (!/^[a-f0-9]{64}$/.test(cacheKey)) {
    return null;
  }
  const resolved = path.resolve(TTS_CACHE_DIR, `${cacheKey}.wav`);
  if (!resolved.startsWith(TTS_CACHE_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function putMemoryCache(key: string, value: Buffer): void {
  if (ttsMemoryCache.has(key)) {
    ttsMemoryCache.delete(key);
  } else if (ttsMemoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = ttsMemoryCache.keys().next().value;
    if (oldestKey) {
      ttsMemoryCache.delete(oldestKey);
    }
  }
  ttsMemoryCache.set(key, value);
}

function extractErrorInfo(err: unknown): { status: number; code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('unauthorized')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: '语音服务密钥无效或未配置，请在 Settings > Secrets 中检查 GEMINI_API_KEY。',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: '当前语音服务请求频率已达上限，请稍等几秒后重试。',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: '语音模型暂不可用，请稍后重试。',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: '语音服务暂时无法响应，请检查网络后重试。',
  };
}

function normalizeMimeType(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIME_TYPES.has(base)) return null;
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mp3') return 'audio/mpeg';
  return base;
}

ensureCacheDir();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    hasKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/tts', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中设置后重试。',
      code: 'MISSING_KEY',
    });
    return;
  }

  const body = req.body ?? {};
  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  const rawVoice = typeof body.voice === 'string' ? body.voice.trim() : 'Kore';
  const rawStyle =
    typeof body.style === 'string' && body.style.trim().length > 0
      ? body.style.trim().slice(0, 120)
      : 'Clear, standard General American English pronunciation teacher, crisp articulation, natural studio recording, no background music.';

  if (!rawText || rawText.length > MAX_TTS_TEXT_LEN) {
    res.status(400).json({
      error: '请提供有效的发音文本（1–240 个字符）。',
      code: 'INVALID_TEXT',
    });
    return;
  }

  if (!ALLOWED_VOICES.has(rawVoice)) {
    res.status(400).json({
      error: '不支持的发音人声选项。',
      code: 'INVALID_VOICE',
    });
    return;
  }

  const cacheKey = crypto
    .createHash('sha256')
    .update(`v1|en-US|${rawVoice}|${rawStyle}|${rawText}`)
    .digest('hex');

  const memHit = ttsMemoryCache.get(cacheKey);
  if (memHit) {
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Cache', 'MEMORY');
    res.send(memHit);
    return;
  }

  const diskPath = getCacheFilePath(cacheKey);
  if (diskPath && fs.existsSync(diskPath)) {
    try {
      const diskBuf = fs.readFileSync(diskPath);
      if (diskBuf.length > 44) {
        putMemoryCache(cacheKey, diskBuf);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Cache', 'DISK');
        res.send(diskBuf);
        return;
      }
    } catch {
      // Proceed to regenerate
    }
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: rawText,
          annotations: [
            {
              type: 'speech_metadata',
              style: rawStyle,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice: rawVoice,
          },
        ],
      },
      store: false,
    });

    const base64Data = interaction.output_audio?.data;
    if (!base64Data) {
      res.status(502).json({
        error: '未能生成有效音频，请稍后重试。',
        code: 'EMPTY_AUDIO',
      });
      return;
    }

    const wavBuffer = Buffer.from(base64Data, 'base64');
    putMemoryCache(cacheKey, wavBuffer);

    if (diskPath) {
      try {
        fs.writeFileSync(diskPath, wavBuffer);
      } catch {
        // Non-fatal disk cache write failure
      }
    }

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Cache', 'MISS');
    res.send(wavBuffer);
  } catch (err) {
    console.error('[TTS Error]', err instanceof Error ? err.message : err);
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

app.post('/api/evaluate', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中设置后重试。',
      code: 'MISSING_KEY',
    });
    return;
  }

  const body = req.body ?? {};
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const mimeType = normalizeMimeType(body.mimeType);
  const targetText = typeof body.targetText === 'string' ? body.targetText.trim().slice(0, 160) : '';
  const targetIpa = typeof body.targetIpa === 'string' ? body.targetIpa.trim().slice(0, 80) : '';
  const phonemeFocus = typeof body.phonemeFocus === 'string' ? body.phonemeFocus.trim().slice(0, 200) : '';

  if (!audioBase64 || !mimeType) {
    res.status(400).json({
      error: '录音数据为空或音频格式不受支持，请重新录制后再试。',
      code: 'INVALID_AUDIO',
    });
    return;
  }

  if (!targetText) {
    res.status(400).json({
      error: '缺少目标发音单词或短语。',
      code: 'MISSING_TARGET',
    });
    return;
  }

  const cleanedBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanedBase64)) {
    res.status(400).json({
      error: '录音编码格式无效，请重新录制。',
      code: 'MALFORMED_AUDIO',
    });
    return;
  }

  const approxBytes = Math.floor((cleanedBase64.replace(/\s/g, '').length * 3) / 4);
  if (approxBytes < 200 || approxBytes > MAX_AUDIO_BYTES) {
    res.status(400).json({
      error: approxBytes < 200 ? '录音时间太短，请清晰朗读后再试。' : '录音文件过大（请控制在 10 秒以内）。',
      code: 'AUDIO_SIZE_OUT_OF_RANGE',
    });
    return;
  }

  const prompt = [
    '你是一位精通通用美式英语（General American, GA）语音学、专门辅导零基础中文母语者的发音教练。',
    `学习者正在模仿跟读目标内容："${targetText}"`,
    targetIpa ? `目标音标：${targetIpa}` : '',
    phonemeFocus ? `核心观察点：${phonemeFocus}` : '',
    '',
    '请直接仔细聆听这段用户录音，并给出诚实、具体、可执行的中文反馈：',
    '1. 如果录音里几乎没有声音、只有底噪、或者说的完全不是目标内容，请如实给出较低分数并说明“未检测到清晰目标发音”。',
    '2. 请听出学习者实际发出的近似音（例如是否把 /θ/ 发成 /s/，把 /iː/ 发成 /ɪ/，把 /æ/ 发成 /e/，是否加了中文尾元音）。',
    '3. 给出 0–100 的综合评分，以及 3–4 项具体口腔肌肉部位（舌位/唇形/下颌/声带/气息）的调整指令。',
    '4. 语言鼓励克制、不吹嘘、直击动作要领，绝不使用晦涩术语堆砌。',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'audio',
          mime_type: mimeType,
          data: cleanedBase64.replace(/\s/g, ''),
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            score: {
              type: 'integer',
              description: '0 到 100 的综合美式发音准确度评分',
            },
            verdict: {
              type: 'string',
              description: '一句话总评，简短清晰',
            },
            heardAs: {
              type: 'string',
              description: '听感上学习者实际发出的音或近似表现，例如：接近 /sɪŋk/ 而非 /θɪŋk/',
            },
            audioDetected: {
              type: 'boolean',
              description: '是否检测到清晰的人声跟读',
            },
            strengths: {
              type: 'array',
              items: { type: 'string' },
              description: '做得好的地方（1–2条）',
            },
            adjustments: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  part: {
                    type: 'string',
                    description: '部位名称，例如：舌位、唇形、下颌、声带、气息',
                  },
                  issue: {
                    type: 'string',
                    description: '检测到的问题或偏差',
                  },
                  action: {
                    type: 'string',
                    description: '零基础立即可执行的肌肉动作指令',
                  },
                },
                required: ['part', 'issue', 'action'],
              },
              description: '具体分部位纠偏动作（2–4条）',
            },
            nextTip: {
              type: 'string',
              description: '一句简短好记的肌肉记忆口诀',
            },
          },
          required: ['score', 'verdict', 'heardAs', 'audioDetected', 'strengths', 'adjustments', 'nextTip'],
        },
      },
      store: false,
    });

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      res.status(502).json({
        error: '听音分析未返回结果，请重新录制后再试。',
        code: 'EMPTY_EVALUATION',
      });
      return;
    }

    const parsed = JSON.parse(rawOutput);
    res.json({
      score: typeof parsed.score === 'number' ? Math.max(0, Math.min(100, Math.round(parsed.score))) : 0,
      verdict: String(parsed.verdict ?? ''),
      heardAs: String(parsed.heardAs ?? ''),
      audioDetected: Boolean(parsed.audioDetected),
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String).slice(0, 3) : [],
      adjustments: Array.isArray(parsed.adjustments)
        ? parsed.adjustments.slice(0, 4).map((item: Record<string, unknown>) => ({
            part: String(item?.part ?? '口腔动作'),
            issue: String(item?.issue ?? ''),
            action: String(item?.action ?? ''),
          }))
        : [],
      nextTip: String(parsed.nextTip ?? ''),
    });
  } catch (err) {
    console.error('[Evaluate Error]', err instanceof Error ? err.message : err);
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`American Phonetic Lab server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
