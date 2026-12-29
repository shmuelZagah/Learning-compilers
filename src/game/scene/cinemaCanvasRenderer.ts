import * as THREE from 'three';
import {drawMotion, hasMotion, MOTION_H, MOTION_W, captionAt} from '../lessons/motion';
import type {LessonScene, LessonVideo} from '../lessons/types';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  const usedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(usedWords).join(' ');
  if (remaining) {
    let tail = remaining;
    while (tail.length > 6 && ctx.measureText(`${tail}…`).width > maxWidth) {
      tail = tail.slice(0, -1);
    }
    lines.push(tail === remaining ? tail : `${tail}…`);
  }
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawBeatDiagram(
  ctx: CanvasRenderingContext2D,
  scene: LessonScene,
  beatIndex: number,
  progress: number,
  x: number,
  y: number,
  w: number,
  h: number,
  accentColor: string,
) {
  // Inner stage background
  const sg = ctx.createLinearGradient(x, y, x, y + h);
  sg.addColorStop(0, '#040a16');
  sg.addColorStop(1, '#0b182e');
  ctx.fillStyle = sg;
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const vid = scene.visualId;

  const drawCards = (
    items: {top: string; main: string; sub: string; color: string; active: boolean}[],
    rowY: number,
    cardH: number,
    dir: 'ltr' | 'rtl' = 'ltr',
  ) => {
    const gap = 14;
    const cw = (w - 48 - gap * (items.length - 1)) / items.length;
    items.forEach((it, idx) => {
      const colIdx = dir === 'rtl' ? items.length - 1 - idx : idx;
      const cx = x + 24 + colIdx * (cw + gap);
      ctx.save();
      ctx.globalAlpha = it.active ? 1 : 0.42;
      ctx.fillStyle = it.active ? `${it.color}33` : '#0f172a';
      drawRoundedRect(ctx, cx, rowY, cw, cardH, 10);
      ctx.fill();
      ctx.strokeStyle = it.active ? it.color : '#334155';
      ctx.lineWidth = it.active ? 3.5 : 1.5;
      ctx.stroke();

      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = it.active ? it.color : '#94a3b8';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText(it.top, cx + cw / 2, rowY + 24);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 22px "Heebo", system-ui, sans-serif';
      ctx.fillText(it.main, cx + cw / 2, rowY + cardH / 2 + 2);

      ctx.direction = 'rtl';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 16px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
      ctx.fillText(it.sub, cx + cw / 2, rowY + cardH - 22);
      ctx.restore();
    });
  };

  if (vid === 'pipeline-overview') {
    drawCards(
      [
        {top: '01', main: 'Lexical', sub: 'טוקנים', color: '#38bdf8', active: beatIndex === 0 || beatIndex === 1},
        {top: '02', main: 'Syntax', sub: 'AST', color: '#38bdf8', active: beatIndex === 1},
        {top: '03', main: 'Semantic', sub: 'טיפוסים', color: '#38bdf8', active: beatIndex === 1},
        {top: '04', main: 'IR', sub: 'ביניים', color: '#f59e0b', active: beatIndex === 2},
        {top: '05', main: 'Opt', sub: 'שיפור', color: '#10b981', active: beatIndex === 3},
        {top: '06', main: 'CodeGen', sub: 'יעד', color: '#10b981', active: beatIndex === 3},
      ],
      y + 38,
      118,
      'ltr',
    );
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText(
      beatIndex <= 1
        ? 'Front End: מבין ובודק את קוד המקור (Lexical · Syntax · Semantic)'
        : beatIndex === 2
          ? 'IR: גשר נייטרלי בין שפת המקור לבין המעבד'
          : 'Back End: אופטימיזציה, בחירת הוראות והקצאת רגיסטרים',
      x + w / 2,
      y + h - 30,
    );
    return;
  }

  if (vid === 'pipeline-trace-fresh') {
    drawCards(
      [
        {top: 'SRC', main: 'price + 2*tax', sub: 'תווים', color: '#94a3b8', active: beatIndex === 0},
        {top: 'LEX', main: 'Token Stream', sub: 'זרימת טוקנים', color: '#38bdf8', active: beatIndex === 1},
        {top: 'SYN', main: 'AST', sub: 'עץ תחבירי', color: '#818cf8', active: beatIndex === 2},
        {top: 'SEM', main: 'Typed AST', sub: 'עץ מטיפוס', color: '#f59e0b', active: beatIndex === 3},
        {top: 'GEN', main: 'Target Code', sub: 'קוד מכונה', color: '#10b981', active: beatIndex === 4},
      ],
      y + 42,
      114,
      'ltr',
    );
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(scene.exampleLtr ?? 'total = price + 2 * tax', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'errors-lexical') {
    drawCards(
      [
        {top: '1 · ID', main: '9meters', sub: 'אסור להתחיל בספרה!', color: '#f43f5e', active: beatIndex === 0},
        {top: '2 · NUM', main: '2.7.1', sub: 'שתי נקודות עשרוניות!', color: '#f43f5e', active: beatIndex === 1},
        {top: '3 · STR', main: '"hello', sub: 'מחרוזת לא סגורה!', color: '#f43f5e', active: beatIndex === 2},
      ],
      y + 44,
      112,
      'ltr',
    );
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fda4af';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText('Lexical Error: תווים / מילים לא חוקיים עוד לפני בניית העץ', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'errors-syntax') {
    drawCards(
      [
        {top: 'OP?', main: '5 km', sub: 'חסר אופרטור ביניהם', color: '#f59e0b', active: beatIndex === 0},
        {top: 'ARG?', main: '* 4', sub: 'חסר אופרנד משמאל', color: '#f59e0b', active: beatIndex === 1},
        {top: 'PAR?', main: '(a + b', sub: 'חסר סוגר סוגר', color: '#f59e0b', active: beatIndex === 2},
      ],
      y + 44,
      112,
      'ltr',
    );
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText('Syntax Error: כל המילים חוקיות לבד, אבל המבנה אינו יוצר AST', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'errors-semantic') {
    drawCards(
      [
        {top: 'TYPE', main: '"hi" - 3', sub: 'אי־התאמת טיפוסים', color: '#a78bfa', active: beatIndex === 0},
        {top: 'DECL', main: 'missingVar + 1', sub: 'משתנה שלא הוגדר', color: '#a78bfa', active: beatIndex === 1},
      ],
      y + 44,
      112,
      'ltr',
    );
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ddd6fe';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText('Semantic Error: המבנה תקין תחבירית, אבל המשמעות או הטיפוס נכשלים', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'errors-runtime-checklist') {
    drawCards(
      [
        {top: 'שלב 1', main: 'Lexical', sub: 'טוקנים חוקיים?', color: '#f43f5e', active: true},
        {top: 'שלב 2', main: 'Syntax', sub: 'עץ AST תקין?', color: '#f59e0b', active: true},
        {top: 'שלב 3', main: 'Semantic', sub: 'טיפוסים והצהרה?', color: '#a78bfa', active: true},
        {top: 'שלב 4', main: 'Runtime', sub: 'תלוי קלט בהרצה!', color: '#38bdf8', active: true},
      ],
      y + 42,
      114,
      'rtl',
    );
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(scene.exampleLtr ?? 'avg = sum / askCount()', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'ci-compiler-lane') {
    drawCards(
      [
        {top: 'קלט א׳', main: 'source.c', sub: 'בלי קלט משתמש', color: '#38bdf8', active: beatIndex === 0},
        {top: 'שלב 1', main: 'Compiler', sub: 'מהדר מראש', color: '#38bdf8', active: beatIndex === 0},
        {top: 'תוצר', main: 'app.exe', sub: 'קובץ הרצה עצמאי', color: '#10b981', active: true},
        {top: 'שלב 2', main: 'Run + Input', sub: 'מריץ שוב ושוב', color: '#10b981', active: beatIndex === 1},
      ],
      y + 42,
      114,
      'ltr',
    );
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText('Compiler לא צריך את קלט המשתמש בזמן ההידור!', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'ci-interpreter-lane') {
    drawCards(
      [
        {top: 'יחד', main: 'source + input', sub: 'נכנסים במקביל', color: '#f59e0b', active: beatIndex === 0},
        {top: 'ביצוע', main: 'Interpreter', sub: 'מבצע בעצמו', color: '#f59e0b', active: true},
        {top: 'פלט', main: 'output', sub: 'ללא executable', color: '#38bdf8', active: beatIndex === 1},
      ],
      y + 42,
      114,
      'ltr',
    );
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 20px "Heebo", system-ui, sans-serif';
    ctx.fillText('Interpreter חייב מקור + קלט יחד ומבצע ישירות ללא קובץ הרצה', x + w / 2, y + h - 28);
    return;
  }

  if (vid === 'ci-shared-frontend' || vid === 'ci-edit-one-line' || vid === 'ci-runtime-and-ir-hub') {
    const cards =
      vid === 'ci-shared-frontend'
        ? [
            {top: 'SHARED', main: 'Lexical + AST', sub: 'משותף לשניהם', color: '#38bdf8', active: beatIndex === 0},
            {top: 'COMPILER', main: 'Target Code', sub: 'מייצר executable', color: '#10b981', active: beatIndex === 1},
            {top: 'INTERP', main: 'Direct Run', sub: 'מריץ ישירות', color: '#f59e0b', active: beatIndex === 1},
          ]
        : vid === 'ci-edit-one-line'
          ? [
              {top: 'BOTH', main: 'Re-parse', sub: 'ניתוח השורה מחדש', color: '#38bdf8', active: beatIndex === 0},
              {top: 'COMPILER', main: 'Rebuild EXE', sub: 'הידור ושמירה מחדש', color: '#10b981', active: beatIndex === 1},
              {top: 'INTERP', main: 'Re-run Src', sub: 'הרצה ישירה', color: '#f59e0b', active: beatIndex === 2},
            ]
          : [
              {top: 'TRAP', main: '50 / k', sub: 'הידור עובר! כשל בריצה', color: '#f43f5e', active: beatIndex === 0},
              {top: 'NO IR', main: '3 × 3 = 9', sub: 'מהדרים מלאים', color: '#f59e0b', active: beatIndex === 1},
              {top: 'WITH IR', main: '3 + 3 = 6', sub: 'מודולים בלבד!', color: '#10b981', active: beatIndex === 1},
            ];
    drawCards(cards, y + 42, 114, 'ltr');
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(scene.exampleLtr ?? '', x + w / 2, y + h - 28);
    return;
  }

  // Fallback crisp storyboard visual for Floors 01–10
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = accentColor;
  ctx.font = '700 22px "Heebo", system-ui, sans-serif';
  ctx.fillText(scene.titleHe, x + w / 2, y + 48);

  if (scene.exampleLtr) {
    ctx.direction = 'ltr';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(scene.exampleLtr.slice(0, 56), x + w / 2, y + 102);
  }

  // Subtle animated beat indicator line
  const barW = w - 120;
  ctx.fillStyle = 'rgba(148,163,184,0.2)';
  ctx.fillRect(x + 60, y + h - 46, barW, 8);
  ctx.fillStyle = accentColor;
  ctx.fillRect(x + 60, y + h - 46, barW * Math.max(0.05, Math.min(1, progress)), 8);
}

export function drawCinemaFrame(
  ctx: CanvasRenderingContext2D,
  options: {
    video: LessonVideo;
    scene: LessonScene;
    sceneIdx: number;
    sceneCount: number;
    beatIndex: number;
    sceneProgress: number;
    globalPct: number;
    playing: boolean;
    muted: boolean;
    hasAudio: boolean;
    speed: number;
    elapsedSec: number;
    totalSec: number;
    completed: boolean;
    accentColor: string;
    animTime: number;
  },
) {
  const {
    video,
    scene,
    sceneIdx,
    sceneCount,
    beatIndex,
    sceneProgress,
    globalPct,
    playing,
    muted,
    hasAudio,
    speed,
    elapsedSec,
    totalSec,
    completed,
    accentColor,
    animTime,
  } = options;

  const W = ctx.canvas.width;
  const H = ctx.canvas.height;

  // Deep cinema backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#040914');
  bg.addColorStop(1, completed ? '#04211a' : '#081427');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top bezel status bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = completed ? '#10b981' : accentColor;
  ctx.fillRect(0, 0, W, 5);

  // Status pill (left)
  const fmt = (s: number) => {
    const c = Math.max(0, Math.floor(s));
    return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
  };
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = playing ? '#34d399' : '#94a3b8';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `${playing ? '● PLAYING' : '❚❚ PAUSED'}  ${fmt(elapsedSec)} / ${fmt(totalSec)}  ${speed}x`,
    24,
    30,
  );

  // Equalizer bars when playing with sound
  if (playing && hasAudio && !muted) {
    for (let i = 0; i < 6; i++) {
      const barH = 8 + Math.abs(Math.sin(animTime * 8 + i * 1.1)) * 18;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(390 + i * 9, 30 - barH / 2, 5, barH);
    }
  }

  // Right side scene title + index
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = completed ? '#6ee7b7' : '#f8fafc';
  ctx.font = '800 23px "Heebo", system-ui, sans-serif';
  ctx.fillText(
    `${sceneIdx + 1}/${sceneCount} · ${scene.titleHe}`,
    W - 24,
    30,
  );

  if (hasMotion(scene.id)) {
    // Motion scenes get almost the whole screen and one spoken sentence at a time
    const k = (H - 176) / MOTION_H;
    ctx.save();
    ctx.translate((W - MOTION_W * k) / 2, 60);
    ctx.scale(k, k);
    drawMotion(ctx, scene.id, sceneProgress);
    ctx.restore();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 22px "Heebo", system-ui, sans-serif';
    wrapText(ctx, captionAt(scene.id, sceneProgress), W - 60, 2).forEach((line, i) => {
      ctx.fillText(line, W / 2, H - 94 + i * 30);
    });
  } else {
  // Visual stage diagram area
  drawBeatDiagram(ctx, scene, beatIndex, sceneProgress, 24, 70, W - 48, 206, accentColor);

  // Subtitle area
  ctx.fillStyle = 'rgba(15,23,42,0.94)';
  drawRoundedRect(ctx, 24, 282, W - 48, 126, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '500 18.5px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
  const subLines = wrapText(ctx, scene.narrationHe, W - 110, 4);
  subLines.forEach((ln, i) => {
    ctx.fillText(ln, W - 48, 294 + i * 26);
  });

  // Golden rule takeaway strip (2 lines max — zero truncation!)
  ctx.fillStyle = completed ? 'rgba(6,78,59,0.78)' : 'rgba(12,74,110,0.56)';
  drawRoundedRect(ctx, 24, 416, W - 48, 56, 10);
  ctx.fill();
  ctx.strokeStyle = completed ? '#10b981' : '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = completed ? '#a7f3d0' : '#bae6fd';
  ctx.font = '700 15.5px "Heebo", system-ui, sans-serif';
  const takeLines = wrapText(ctx, scene.takeawayHe, W - 112, 2);
  if (takeLines.length === 1) {
    ctx.fillText(takeLines[0] ?? video.subtitleHe, W / 2, 444);
  } else {
    ctx.fillText(takeLines[0] ?? '', W / 2, 434);
    ctx.fillText(takeLines[1] ?? '', W / 2, 456);
  }

  }

  // Bottom global scrubber bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, H - 28, W - 48, 12);
  ctx.fillStyle = completed ? '#10b981' : '#38bdf8';
  ctx.fillRect(24, H - 28, Math.max(0, Math.min(1, globalPct)) * (W - 48), 12);

  // Chapter ticks
  ctx.fillStyle = '#020617';
  for (let i = 1; i < sceneCount; i++) {
    const tx = 24 + (i / sceneCount) * (W - 48);
    ctx.fillRect(tx - 1, H - 28, 2, 12);
  }
}

/** The board beside the screen: rules collected so far in this scene. */
export function drawRuleBoard(ctx: CanvasRenderingContext2D, rules: string[], hasQuestion: boolean) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = '#081427';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 40px "Heebo", system-ui, sans-serif';
  ctx.fillText('לוח החוקים', W / 2, 46);
  ctx.textAlign = 'right';
  let y = 110;
  rules.forEach((rule, i) => {
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 27px "Heebo", system-ui, sans-serif';
    for (const line of wrapText(ctx, `${i + 1}. ${rule}`, W - 60, 4)) {
      ctx.fillText(line, W - 30, y);
      y += 36;
    }
    y += 22;
  });
  if (hasQuestion) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 25px "Heebo", system-ui, sans-serif';
    ctx.fillText('בסוף הקטע יש שאלה · E למסך גדול', W / 2, H - 36);
  }
}

export function createControlButtonTexture(
  labelTop: string,
  labelSub: string,
  color: string,
  active = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = active ? '#0b192c' : '#0f172a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 14 : 8;
    ctx.strokeRect(active ? 7 : 4, active ? 7 : 4, active ? 242 : 248, active ? 114 : 120);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = active ? color : '#f8fafc';
    ctx.font = '800 44px "Heebo", system-ui, sans-serif';
    ctx.fillText(labelTop, 128, 48);

    ctx.direction = 'rtl';
    ctx.font = '800 24px "Heebo", system-ui, sans-serif';
    ctx.fillStyle = active ? '#f8fafc' : '#cbd5e1';
    ctx.fillText(labelSub, 128, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
