import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {GoogleGenAI} from '@google/genai';
import {getAllBespokeVideos} from '../src/game/lessons/floor00Videos';

const OUT_DIR = path.resolve('public/audio/lessons');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');
const FORCE = process.argv.includes('--force');

function toSpokenHebrewText(raw: string): string {
  return raw
    .replace(/\b=\b/g, 'שווה')
    .replace(/ = /g, ' שווה ')
    .replace(/ \/ /g, ' חלקי ')
    .replace(/ \* /g, ' כפול ')
    .replace(/ \+ /g, ' ועוד ')
    .replace(/ - /g, ' פחות ')
    .replace(/;/g, '. ')
    .replace(/—/g, ', ')
    .replace(/־/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function getAudioDurationSec(filePath: string): number {
  const out = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    {encoding: 'utf8'},
  ).trim();
  const val = Number.parseFloat(out);
  return Number.isFinite(val) && val > 0 ? Number(val.toFixed(2)) : 0;
}

async function generateOne(
  audioAi: GoogleGenAI,
  sceneId: string,
  narrationHe: string,
): Promise<{url: string; durationSec: number; bytes: number}> {
  const mp3Path = path.join(OUT_DIR, `${sceneId}.mp3`);
  if (!FORCE && fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 2000) {
    const durationSec = getAudioDurationSec(mp3Path);
    const bytes = fs.statSync(mp3Path).size;
    console.log(`[SKIP] ${sceneId}.mp3 (${durationSec}s, ${Math.round(bytes / 1024)} KB)`);
    return {url: `/audio/lessons/${sceneId}.mp3`, durationSec, bytes};
  }

  const spokenText = toSpokenHebrewText(narrationHe);
  console.log(`[GEN ] ${sceneId} (${spokenText.length} chars)...`);

  let interaction;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: spokenText,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  'Clear, friendly, encouraging university computer science lecturer speaking Hebrew fluently. Pronounce English technical terms naturally and pause slightly at commas and periods.',
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              language: 'he-IL',
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });
      break;
    } catch (err: unknown) {
      const status = (err as {status?: number})?.status;
      if (status === 429 && attempt < 5) {
        const waitSec = 38;
        console.log(`[WAIT] Rate limit 429 on ${sceneId} — sleeping ${waitSec}s (attempt ${attempt}/5)`);
        await new Promise((r) => setTimeout(r, waitSec * 1000));
        continue;
      }
      throw err;
    }
  }
  if (!interaction) {
    throw new Error(`Failed to generate audio for scene ${sceneId}`);
  }

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No audio data returned for scene ${sceneId}`);
  }

  const tmpWav = path.join(OUT_DIR, `${sceneId}.tmp.wav`);
  fs.writeFileSync(tmpWav, Buffer.from(audio.data, 'base64'));

  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        tmpWav,
        '-codec:a',
        'libmp3lame',
        '-ac',
        '1',
        '-ar',
        '24000',
        '-b:a',
        '64k',
        mp3Path,
      ],
      {stdio: 'ignore'},
    );
  } finally {
    if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
  }

  const durationSec = getAudioDurationSec(mp3Path);
  const bytes = fs.statSync(mp3Path).size;
  console.log(`[OK  ] ${sceneId}.mp3 (${durationSec}s, ${Math.round(bytes / 1024)} KB)`);
  return {url: `/audio/lessons/${sceneId}.mp3`, durationSec, bytes};
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment');
  }

  fs.mkdirSync(OUT_DIR, {recursive: true});

  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const videos = getAllBespokeVideos();
  const manifest: Record<string, {url: string; durationSec: number; bytes: number}> = fs.existsSync(
    MANIFEST_PATH,
  )
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : {};

  for (const video of videos) {
    for (const scene of video.scenes) {
      const entry = await generateOne(audioAi, scene.id, scene.narrationHe);
      manifest[scene.id] = entry;
      // Flush manifest incrementally so partial progress is saved
      fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    }
  }

  const totalBytes = Object.values(manifest).reduce((a, b) => a + b.bytes, 0);
  const totalSec = Object.values(manifest).reduce((a, b) => a + b.durationSec, 0);
  console.log(
    `Done! Saved ${Object.keys(manifest).length} clips (${totalSec.toFixed(1)}s, ${(totalBytes / 1024 / 1024).toFixed(2)} MB) to public/audio/lessons/`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
