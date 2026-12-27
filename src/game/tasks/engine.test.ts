import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import type {
  Building,
  ColorLevel,
  CutterLevel,
  GameLevel,
  LevelsFile,
  RouterLevel,
  SlotsLevel,
  StepsLevel,
  TableLevel,
} from '../../content/types';
import {createDefaultSave, recordLevelResult} from '../../state/saveStore';
import {
  computeStars,
  getSegmentsFromCuts,
  gradeColoring,
  gradeCutter,
  gradeRouterItem,
  gradeSlots,
  gradeStep,
  gradeTable,
  isFixedSlotLine,
  runMaximalMunchLexer,
  type TableGridState,
} from './engine';

const LEVELS_PATH = path.resolve(import.meta.dirname, '../../../public/game/levels.json');
const BUILDING_PATH = path.resolve(import.meta.dirname, '../../../public/game/building.json');

const levelsFile: LevelsFile = JSON.parse(fs.readFileSync(LEVELS_PATH, 'utf8'));
const building: Building = JSON.parse(fs.readFileSync(BUILDING_PATH, 'utf8'));

function solveRouter(level: RouterLevel): number {
  let mistakes = 0;
  for (const item of level.items) {
    const res = gradeRouterItem(item, item.bin);
    if (!res.ok) mistakes += 1;
  }
  return mistakes;
}

function solveCutter(level: CutterLevel): number {
  const cuts: number[] = [];
  for (let i = 0; i < level.solution.length - 1; i++) {
    cuts.push(level.solution[i]!.end);
  }
  const segs = getSegmentsFromCuts(level.input, cuts);
  const byStartEnd = new Map<string, string>();
  for (const s of level.solution) {
    byStartEnd.set(`${s.start}-${s.end}`, s.token);
  }
  const submitted = segs.map((seg) => ({
    lexeme: seg.lexeme,
    token: byStartEnd.get(seg.key) ?? '',
  }));
  const res = gradeCutter(level, submitted);
  return res.ok ? 0 : 1;
}

function solveSteps(level: StepsLevel): number {
  let mistakes = 0;
  for (const step of level.steps) {
    const res = gradeStep(step, [...step.answer]);
    if (!res.ok) mistakes += 1;
  }
  return mistakes;
}

function solveTable(level: TableLevel): number {
  const grid: TableGridState = {};
  for (const r of level.rows) {
    grid[r] = {};
    for (const c of level.columns) {
      grid[r]![c] = [...(level.answer[r]?.[c] ?? [])];
    }
  }
  const res = gradeTable(level, grid);
  return res.ok ? 0 : res.wrongCells.length;
}

function solveSlots(level: SlotsLevel): number {
  const selections: Record<number, string> = {};
  level.lines.forEach((line, idx) => {
    if (!isFixedSlotLine(line)) {
      selections[idx] = line.answer;
    }
  });
  const res = gradeSlots(level, selections);
  return res.ok ? 0 : res.wrongIndices.length;
}

function solveColor(level: ColorLevel): number {
  const res = gradeColoring(level, level.example_solution);
  return res.ok ? 0 : res.conflictEdges.length + res.uncoloredNodes.length;
}

function solveLevel(level: GameLevel): number {
  switch (level.renderer) {
    case 'router':
      return solveRouter(level);
    case 'cutter':
      return solveCutter(level);
    case 'steps':
      return solveSteps(level);
    case 'table':
      return solveTable(level);
    case 'slots':
      return solveSlots(level);
    case 'color':
      return solveColor(level);
  }
}

describe('task station grading engine', () => {
  it('computes star ratings accurately', () => {
    expect(computeStars(0)).toBe(3);
    expect(computeStars(1)).toBe(2);
    expect(computeStars(2)).toBe(2);
    expect(computeStars(3)).toBe(1);
    expect(computeStars(10)).toBe(1);
  });

  it('solves all 65 game levels at 3 stars through the shared grading engine', () => {
    expect(levelsFile.levels.length).toBe(65);
    const failures: string[] = [];

    for (const level of levelsFile.levels) {
      const mistakes = solveLevel(level);
      const stars = computeStars(mistakes);
      if (mistakes !== 0 || stars !== 3) {
        failures.push(`${level.id} (${level.renderer}): mistakes=${mistakes}, stars=${stars}`);
      }
    }

    expect(failures).toEqual([]);
  });

  it('runs the real maximal-munch lexer identically to solution on every cutter level', () => {
    const cutters = levelsFile.levels.filter((l): l is CutterLevel => l.renderer === 'cutter');
    expect(cutters.length).toBe(4);

    for (const level of cutters) {
      const lexed = runMaximalMunchLexer(level.rules, level.input);
      const res = gradeCutter(level, lexed);
      expect(res.ok, `${level.id}: ${res.whyHe ?? ''}`).toBe(true);
    }
  });

  it('rejects wrong answers for every single renderer and returns feedback', () => {
    // router
    const router = levelsFile.levels.find((l): l is RouterLevel => l.renderer === 'router')!;
    const wrongBin = router.bins.find((b) => b !== router.items[0]!.bin)!;
    const routerRes = gradeRouterItem(router.items[0]!, wrongBin);
    expect(routerRes.ok).toBe(false);
    expect(routerRes.whyHe).toBeTruthy();

    // cutter: wrong cut & wrong token
    const cutter = levelsFile.levels.find((l): l is CutterLevel => l.renderer === 'cutter')!;
    const badCutter = cutter.solution.map((s, i) =>
      i === 0 ? {lexeme: s.lexeme, token: s.token === 'ERROR' ? 'ID' : 'ERROR'} : s,
    );
    const cutterRes = gradeCutter(cutter, badCutter);
    expect(cutterRes.ok).toBe(false);
    expect(cutterRes.mismatchIndex).toBe(0);

    // steps: single & multi
    const stepsSingle = levelsFile.levels
      .filter((l): l is StepsLevel => l.renderer === 'steps')
      .flatMap((l) => l.steps)
      .find((s) => !s.multi && s.choices.length > 1)!;
    const wrongSingleChoice = stepsSingle.choices.find((c) => c !== stepsSingle.answer[0])!;
    expect(gradeStep(stepsSingle, [wrongSingleChoice]).ok).toBe(false);

    const stepsMulti = levelsFile.levels
      .filter((l): l is StepsLevel => l.renderer === 'steps')
      .flatMap((l) => l.steps)
      .find((s) => s.multi && s.answer.length > 0 && s.answer.length < s.choices.length)!;
    expect(gradeStep(stepsMulti, []).ok).toBe(false);
    expect(gradeStep(stepsMulti, [...stepsMulti.choices]).ok).toBe(false);

    // table: order-independent pass + empty-cell fail + wrong-chip fail
    const tableWithEmpty = levelsFile.levels.find(
      (l): l is TableLevel =>
        l.renderer === 'table' &&
        l.rows.some((r) => l.columns.some((c) => (l.answer[r]?.[c]?.length ?? 0) === 0)),
    )!;
    const reversedGrid: TableGridState = {};
    for (const r of tableWithEmpty.rows) {
      reversedGrid[r] = {};
      for (const c of tableWithEmpty.columns) {
        reversedGrid[r]![c] = [...(tableWithEmpty.answer[r]?.[c] ?? [])].reverse();
      }
    }
    expect(gradeTable(tableWithEmpty, reversedGrid).ok).toBe(true);

    const emptyCoord = (() => {
      for (const r of tableWithEmpty.rows) {
        for (const c of tableWithEmpty.columns) {
          if ((tableWithEmpty.answer[r]?.[c]?.length ?? 0) === 0) return {r, c};
        }
      }
      throw new Error('Expected empty cell');
    })();
    reversedGrid[emptyCoord.r]![emptyCoord.c] = [tableWithEmpty.chips?.[0] ?? 'X'];
    const badTableRes = gradeTable(tableWithEmpty, reversedGrid);
    expect(badTableRes.ok).toBe(false);
    expect(badTableRes.wrongCells).toEqual([{row: emptyCoord.r, col: emptyCoord.c}]);

    // slots
    const slots = levelsFile.levels.find((l): l is SlotsLevel => l.renderer === 'slots')!;
    const badSlots: Record<number, string> = {};
    let firstSlotIdx = -1;
    slots.lines.forEach((line, idx) => {
      if (!isFixedSlotLine(line)) {
        if (firstSlotIdx === -1) {
          firstSlotIdx = idx;
          badSlots[idx] = line.options.find((o) => o !== line.answer)!;
        } else {
          badSlots[idx] = line.answer;
        }
      }
    });
    const slotsRes = gradeSlots(slots, badSlots);
    expect(slotsRes.ok).toBe(false);
    expect(slotsRes.wrongIndices).toEqual([firstSlotIdx]);

    // color: edge conflict + uncolored + out of range
    const color = levelsFile.levels.find((l): l is ColorLevel => l.renderer === 'color')!;
    const conflict: Record<string, number> = {};
    for (const n of color.nodes) conflict[n] = 0;
    const conflictRes = gradeColoring(color, conflict);
    expect(conflictRes.ok).toBe(false);
    expect(conflictRes.conflictEdges.length).toBeGreaterThan(0);

    const missingOne = {...color.example_solution};
    delete missingOne[color.nodes[0]!];
    expect(gradeColoring(color, missingOne).ok).toBe(false);
    expect(gradeColoring(color, missingOne).uncoloredNodes).toContain(color.nodes[0]);
  });

  it('accepts any valid alternate k-coloring (not just example_solution)', () => {
    const colors = levelsFile.levels.filter((l): l is ColorLevel => l.renderer === 'color');
    for (const level of colors) {
      const permuted: Record<string, number> = {};
      for (const node of level.nodes) {
        permuted[node] = (level.example_solution[node]! + 1) % level.k;
      }
      expect(permuted[level.nodes[0]!]).not.toBe(level.example_solution[level.nodes[0]!]);
      expect(gradeColoring(level, permuted).ok).toBe(true);
    }
  });

  it('persists cleared task levels into saveStore and keeps best star rating on replay', () => {
    const room = building.floors[0]!.rooms[0]!;
    let save = createDefaultSave();
    const firstLevel = room.stations.tasks[0]!;
    save = recordLevelResult(save, firstLevel, {stars: 2, mistakes: 1, timeMs: 4200, cleared: true, xpReward: 40});
    expect(save.levelResults[firstLevel]?.cleared).toBe(true);
    expect(save.levelResults[firstLevel]?.stars).toBe(2);
    expect(save.xp).toBe(40);

    // Replay with 3 stars upgrades stars without double-awarding clear XP
    save = recordLevelResult(save, firstLevel, {stars: 3, mistakes: 0, timeMs: 3100, cleared: true, xpReward: 45});
    expect(save.levelResults[firstLevel]?.stars).toBe(3);
    expect(save.levelResults[firstLevel]?.mistakes).toBe(0);
    expect(save.levelResults[firstLevel]?.bestTimeMs).toBe(3100);
    expect(save.levelResults[firstLevel]?.attempts).toBe(2);
    expect(save.xp).toBe(40);
  });
});
