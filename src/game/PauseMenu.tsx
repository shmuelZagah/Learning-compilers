import {useState, type ChangeEvent} from 'react';
import {
  BarChart3,
  BookMarked,
  Download,
  LayoutDashboard,
  Play,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {SaveSettings, SaveState} from '../state/saveStore';

export function PauseMenu({
  save,
  webglAvailable: _webglAvailable,
  masterySummary,
  onUpdateSettings,
  onExportSave,
  onImportJson,
  onResetSave,
  onOpenMasteryMap,
  onOpenGlossary,
  onResume,
  onExitToExplorer,
}: {
  save: SaveState;
  webglAvailable: boolean;
  masterySummary?: {conceptCount: number; trapCount: number; readinessPercent: number};
  onUpdateSettings: (patch: Partial<SaveSettings>) => void;
  onExportSave: () => void;
  onImportJson: (raw: string) => {ok: true} | {ok: false; error: string};
  onResetSave: () => void;
  onOpenMasteryMap?: () => void;
  onOpenGlossary: () => void;
  onResume: () => void;
  onExitToExplorer: () => void;
}) {
  const [feedback, setFeedback] = useState<{kind: 'ok' | 'error'; text: string} | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    if (res.ok) {
      setFeedback({kind: 'ok', text: `הקובץ ${file.name} יובא בהצלחה.`});
    } else {
      setFeedback({kind: 'error', text: res.error});
    }
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-menu-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-line-strong bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <h2 id="pause-menu-title" className="text-xl font-bold text-ink">
            תפריט השהייה והגדרות
          </h2>
          <button
            type="button"
            onClick={onResume}
            aria-label="חזור למשחק"
            className="cursor-pointer rounded-lg border border-line p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>המשך במשחק</span>
          </button>

          {onOpenMasteryMap && (
            <button
              type="button"
              onClick={onOpenMasteryMap}
              aria-label="פתח מפת שליטה"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2 text-sm font-semibold text-accent transition-colors hover:opacity-90"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">
                {masterySummary
                  ? `מפת שליטה (${masterySummary.conceptCount} מושגים · ${masterySummary.trapCount} מלכודות)`
                  : 'מפת שליטה'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGlossary}
            aria-label="פתח מילון מושגים"
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-subtle px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface"
          >
            <BookMarked className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">
              מילון מושגים ({save.glossaryEntries.length})
            </span>
          </button>

          <div className="space-y-3 rounded-xl border border-line bg-surface-subtle/60 p-4 text-sm">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="font-medium text-ink">צליל ואפקטים</span>
              <input
                type="checkbox"
                checked={save.settings.sound}
                onChange={(e) => onUpdateSettings({sound: e.target.checked})}
                className="h-4 w-4 cursor-pointer accent-accent"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="font-medium text-ink">הפחתת תנועה</span>
              <input
                type="checkbox"
                checked={save.settings.reducedMotion}
                onChange={(e) => onUpdateSettings({reducedMotion: e.target.checked})}
                className="h-4 w-4 cursor-pointer accent-accent"
              />
            </label>

            <label className="block space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">רגישות עכבר</span>
                <Ltr className="tabular-nums text-ink-muted">
                  {save.settings.mouseSensitivity.toFixed(1)}x
                </Ltr>
              </div>
              <input
                type="range"
                min={0.2}
                max={3}
                step={0.1}
                value={save.settings.mouseSensitivity}
                onChange={(e) =>
                  onUpdateSettings({mouseSensitivity: Number.parseFloat(e.target.value)})
                }
                className="w-full cursor-pointer accent-accent"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportSave}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ייצוא שמירה</span>
            </button>

            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ייבוא JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleFileImport}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-danger/30 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger-soft"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>איפוס שמירה</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                    setFeedback({kind: 'ok', text: 'השמירה אופסה בהצלחה.'});
                  }}
                  className="cursor-pointer rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white"
                >
                  אשר איפוס
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs text-ink"
                >
                  ביטול
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onExitToExplorer}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>סייר התוכן</span>
            </button>
          </div>

          {feedback && (
            <p
              role="status"
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                feedback.kind === 'ok'
                  ? 'border-ok/30 bg-ok-soft text-ok'
                  : 'border-danger/30 bg-danger-soft text-danger'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
