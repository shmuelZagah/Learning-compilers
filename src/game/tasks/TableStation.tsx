import {useState} from 'react';
import {AlertCircle, CheckCircle2, RotateCcw, X} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {TableLevel} from '../../content/types';
import {gradeTable, type TableGridState} from './engine';
import type {StationProps} from './RouterStation';
import {ShowPanels} from './ShowPanels';

function createEmptyGrid(level: TableLevel): TableGridState {
  const grid: TableGridState = {};
  for (const r of level.rows) {
    grid[r] = {};
    for (const c of level.columns) {
      grid[r]![c] = [];
    }
  }
  return grid;
}

export function TableStation({
  level,
  onMistake,
  onComplete,
}: StationProps<TableLevel>) {
  const [grid, setGrid] = useState<TableGridState>(() => createEmptyGrid(level));
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [draggingChip, setDraggingChip] = useState<string | null>(null);
  const [failedChecks, setFailedChecks] = useState(0);
  const [wrongSet, setWrongSet] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(null);

  const chips = level.chips ?? [];

  const toggleChipInCell = (row: string, col: string, chip: string) => {
    setGrid((prev) => {
      const current = prev[row]?.[col] ?? [];
      const exists = current.includes(chip);
      const next = exists ? current.filter((x) => x !== chip) : [...current, chip];
      return {
        ...prev,
        [row]: {
          ...prev[row],
          [col]: next,
        },
      };
    });
    setWrongSet((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      next.delete(`${row}::${col}`);
      return next;
    });
    setFeedback(null);
  };

  const removeChipFromCell = (row: string, col: string, chip: string) => {
    setGrid((prev) => ({
      ...prev,
      [row]: {
        ...prev[row],
        [col]: (prev[row]?.[col] ?? []).filter((x) => x !== chip),
      },
    }));
    setFeedback(null);
  };

  const handleCheck = () => {
    const res = gradeTable(level, grid);
    if (res.ok) {
      setWrongSet(new Set());
      setFeedback({ok: true, text: `מצוין! כל ${res.totalCells} התאים בטבלה מדויקים.`});
      onComplete();
      return;
    }

    const nextFailures = failedChecks + 1;
    setFailedChecks(nextFailures);
    onMistake(res.whyHe);

    if (nextFailures >= 2) {
      // Reveal exact wrong cells and level why_he starting from the second failed check
      setWrongSet(new Set(res.wrongCells.map((w) => `${w.row}::${w.col}`)));
      setFeedback({
        ok: false,
        text: `נותרו ${res.wrongCells.length} תאים שגויים (מסומנים באדום). ${res.whyHe ?? ''}`.trim(),
      });
    } else {
      // First failed check: keep cells unhighlighted so the player self-debugs first
      setWrongSet(new Set());
      setFeedback({
        ok: false,
        text: `${res.correctCount}/${res.totalCells} תאים נכונים. נסה לבדוק שוב — בבדיקה שנייה לא נכונה התאים השגויים יסומנו עם רמז.`,
      });
    }
  };

  const handleReset = () => {
    setGrid(createEmptyGrid(level));
    setWrongSet(new Set());
    setFailedChecks(0);
    setFeedback(null);
    setActiveChip(null);
  };

  return (
    <div dir="rtl" className="space-y-4">
      <ShowPanels show={level.show} />

      {/* Chip palette (supports drag-and-drop AND click/keyboard placement) */}
      <section aria-label="מחסנית תוויות להצבה בטבלה" className="space-y-2 rounded-xl border border-line-strong bg-surface-subtle/60 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-ink">
            תוויות זמינות (גררו לתא, או לחצו לבחירה ואז לחצו על תא):
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>נקה טבלה</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {chips.map((chip) => {
            const selected = activeChip === chip;
            return (
              <button
                key={chip}
                type="button"
                draggable
                onDragStart={(e) => {
                  setDraggingChip(chip);
                  e.dataTransfer.setData('text/plain', chip);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onDragEnd={() => setDraggingChip(null)}
                onClick={() => setActiveChip((prev) => (prev === chip ? null : chip))}
                aria-pressed={selected}
                aria-label={`תווית ${chip}${selected ? ' (נבחרה להצבה)' : ''}`}
                className={`cursor-pointer rounded-lg border-2 px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  selected
                    ? 'border-accent bg-accent text-white shadow-sm'
                    : 'border-line-strong bg-surface text-ink hover:border-accent/60 hover:bg-accent-soft/50'
                }`}
              >
                <Ltr>{chip}</Ltr>
              </button>
            );
          })}
        </div>
      </section>

      {/* Matrix grid */}
      <div className="overflow-x-auto rounded-xl border border-line-strong bg-surface shadow-2xs">
        <table dir="ltr" className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-surface-subtle text-ink">
              <th className="w-24 border-b border-r border-line-strong px-3 py-2.5 text-left font-mono text-xs font-bold text-ink-soft">
                #
              </th>
              {level.columns.map((col) => (
                <th
                  key={col}
                  className="min-w-[120px] border-b border-r border-line-strong px-3 py-2.5 text-center font-mono text-xs font-bold last:border-r-0"
                >
                  <Ltr>{col}</Ltr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {level.rows.map((row) => (
              <tr key={row} className="border-b border-line last:border-b-0">
                <th className="border-r border-line-strong bg-surface-subtle/60 px-3 py-2.5 text-left font-mono text-xs font-bold text-ink">
                  <Ltr>{row}</Ltr>
                </th>
                {level.columns.map((col) => {
                  const key = `${row}::${col}`;
                  const cellChips = grid[row]?.[col] ?? [];
                  const isWrong = wrongSet.has(key);

                  return (
                    <td
                      key={col}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'copy';
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const chip = draggingChip ?? e.dataTransfer.getData('text/plain');
                        if (chip && chips.includes(chip)) {
                          if (!cellChips.includes(chip)) {
                            toggleChipInCell(row, col, chip);
                          }
                        }
                        setDraggingChip(null);
                      }}
                      onClick={() => {
                        if (activeChip) toggleChipInCell(row, col, activeChip);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && activeChip) {
                          e.preventDefault();
                          toggleChipInCell(row, col, activeChip);
                        }
                      }}
                      tabIndex={activeChip ? 0 : -1}
                      aria-label={`תא שורה ${row} עמודה ${col}${isWrong ? ' (שגוי)' : ''}`}
                      className={`min-h-[52px] border-r border-line px-2 py-2 align-top transition-colors last:border-r-0 ${
                        isWrong
                          ? 'bg-danger-soft/80 ring-2 ring-inset ring-danger'
                          : activeChip
                            ? 'cursor-pointer hover:bg-accent-soft/50'
                            : 'bg-surface'
                      }`}
                    >
                      <div className="flex min-h-[34px] flex-wrap items-center gap-1">
                        {cellChips.length === 0 ? (
                          <span className="text-[11px] text-ink-soft/60">—</span>
                        ) : (
                          cellChips.map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent"
                            >
                              <Ltr>{c}</Ltr>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeChipFromCell(row, col, c);
                                }}
                                aria-label={`הסר ${c} מתא ${row}, ${col}`}
                                className="cursor-pointer rounded text-accent/70 hover:text-danger"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? 'border-ok/35 bg-ok-soft text-ok'
              : 'border-danger/35 bg-danger-soft text-danger'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="leading-relaxed">
            <IsolatedProse text={feedback.text} />
          </div>
        </div>
      )}

      {/* Check action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleCheck}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>בדיקה</span>
        </button>
        {failedChecks > 0 && (
          <span className="text-xs font-medium text-ink-soft tabular-nums">
            בדיקות כושלות: {failedChecks}
          </span>
        )}
      </div>
    </div>
  );
}
