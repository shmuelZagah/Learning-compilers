import {useState, type ChangeEvent} from 'react';
import {Archive, Download, RotateCcw, Upload} from 'lucide-react';
import type {LoadedContent} from '../content/types';
import type {SaveSettings, SaveState} from '../state/saveStore';
import {exportSaveJson} from '../state/saveStore';
import {Ltr} from './Ltr';

export function SaveSettingsView({
  content,
  save,
  archiveEnabled,
  archiveLoading,
  onToggleArchive,
  onUpdateSettings,
  onImportJson,
  onResetSave,
  onExportSave,
}: {
  content: LoadedContent;
  save: SaveState;
  archiveEnabled: boolean;
  archiveLoading: boolean;
  onToggleArchive: (enabled: boolean) => void;
  onUpdateSettings: (patch: Partial<SaveSettings>) => void;
  onImportJson: (raw: string) => {ok: true} | {ok: false; error: string};
  onResetSave: () => void;
  onExportSave: () => void;
}) {
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<{kind: 'ok' | 'error'; message: string} | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleImportText = () => {
    const res = onImportJson(importText);
    if (res.ok) {
      setFeedback({kind: 'ok', message: 'השמירה יובאה בהצלחה ונשמרה בדפדפן.'});
      setImportText('');
    } else {
      setFeedback({kind: 'error', message: res.error});
    }
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    if (res.ok) {
      setFeedback({kind: 'ok', message: `הקובץ ${file.name} יובא בהצלחה.`});
    } else {
      setFeedback({kind: 'error', message: res.error});
    }
    event.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-6 space-y-5">
          <h2 className="text-xl font-bold text-ink">הגדרות משחק ותצוגה</h2>
          <div className="space-y-4">
            <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-line pb-3">
              <div className="space-y-0.5">
                <span className="block text-sm font-medium text-ink">צליל ואפקטים</span>
                <span className="block text-xs text-ink-soft">הפעלת משוב קולי בתחנות ובחידות</span>
              </div>
              <input
                type="checkbox"
                checked={save.settings.sound}
                onChange={(e) => onUpdateSettings({sound: e.target.checked})}
                className="h-4 w-4 accent-accent cursor-pointer"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-line pb-3">
              <div className="space-y-0.5">
                <span className="block text-sm font-medium text-ink">הפחתת תנועה</span>
                <span className="block text-xs text-ink-soft">מצמצם אנימציות ומעברים בממשק</span>
              </div>
              <input
                type="checkbox"
                checked={save.settings.reducedMotion}
                onChange={(e) => onUpdateSettings({reducedMotion: e.target.checked})}
                className="h-4 w-4 accent-accent cursor-pointer"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-line pb-3">
              <div className="space-y-0.5">
                <span className="block text-sm font-medium text-ink">
                  מצב דו-ממדי (<Ltr>2D Mode</Ltr>)
                </span>
                <span className="block text-xs text-ink-soft">
                  ניווט ישיר ללא מנוע תלת-ממדי
                </span>
              </div>
              <input
                type="checkbox"
                checked={save.settings.mode2D}
                onChange={(e) => onUpdateSettings({mode2D: e.target.checked})}
                className="h-4 w-4 accent-accent cursor-pointer"
              />
            </label>

            <label className="block space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-ink">רגישות עכבר</span>
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  <Ltr>{save.settings.mouseSensitivity.toFixed(2)}x</Ltr>
                </span>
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
                className="w-full accent-accent cursor-pointer"
              />
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-ink">מצב שמירה מקומי</h2>
            <Ltr className="text-xs text-ink-soft">schema v{save.version}</Ltr>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-line bg-surface-subtle/50 p-3">
              <dt className="text-xs text-ink-soft">XP</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                {save.xp}
              </dd>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/50 p-3">
              <dt className="text-xs text-ink-soft">בלוקי הוראה שהושלמו</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                {save.completedTeachingBlocks.length}
              </dd>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/50 p-3">
              <dt className="text-xs text-ink-soft">חדרים / שומרים</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                {save.clearedRooms.length} / {save.clearedGuardians.length}
              </dd>
            </div>
            <div className="rounded-lg border border-line bg-surface-subtle/50 p-3">
              <dt className="text-xs text-ink-soft">תור נקודות חולשה</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                {save.weakSpotQueue.length}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onExportSave}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>הורד קובץ JSON</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>טען מקובץ JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-danger/30 bg-surface px-3 py-2 text-xs font-medium text-danger transition-colors hover:bg-danger-soft"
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
                    setFeedback({kind: 'ok', message: 'השמירה אופסה.'});
                  }}
                  className="cursor-pointer rounded-lg bg-danger px-3 py-2 text-xs font-semibold text-white"
                >
                  אשר איפוס
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink"
                >
                  ביטול
                </button>
              </div>
            )}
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
              {feedback.message}
            </p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-ink">ייבוא / תצוגה של שמירת JSON</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="save-import-textarea" className="block text-xs font-medium text-ink-soft">
              הדבקת JSON לייבוא
            </label>
            <textarea
              id="save-import-textarea"
              dir="ltr"
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{"version": 1, "xp": 0, ...}'
              className="ltr-isolate w-full rounded-lg border border-line bg-surface-subtle p-3 text-xs text-ink focus:border-accent focus:outline-none"
            />
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={handleImportText}
              className="cursor-pointer rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              ייבא שמירה
            </button>
          </div>
          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-soft">מצב שמור נוכחי</span>
            <Ltr block className="max-h-52 overflow-y-auto text-[11px]">
              {exportSaveJson(save)}
            </Ltr>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Archive className="mt-0.5 h-5 w-5 text-ink-soft shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-ink">חבילות ארכיון שהוחלפו (כבוי כברירת מחדל)</h3>
              <p className="text-xs text-ink-muted">
                חבילות ב־<Ltr>legacy_superseded_packs</Ltr> אינן נטענות בקמפיין הראשי כדי למנוע כפילות.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={archiveEnabled}
              onChange={(e) => onToggleArchive(e.target.checked)}
              className="h-4 w-4 accent-accent cursor-pointer"
            />
            <span>טען ארכיון</span>
          </label>
        </div>

        {archiveLoading && (
          <p className="text-xs text-ink-soft">טוען חבילות ארכיון...</p>
        )}

        {archiveEnabled && !archiveLoading && content.archivePacks.length > 0 && (
          <div className="space-y-3 border-t border-line pt-4">
            {content.archivePacks.map(({entry, pack}) => (
              <div key={entry.topic_id} className="rounded-lg border border-warn/30 bg-warn-soft/40 p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {pack.title_he} (<Ltr>{entry.topic_id}</Ltr>)
                  </span>
                  <span className="tabular-nums text-ink-muted">
                    {entry.teaching_blocks} בלוקי הוראה · {entry.challenges} אתגרים
                  </span>
                </div>
                <p className="text-ink-muted">
                  <Ltr>{entry.builder_instruction}</Ltr>
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
