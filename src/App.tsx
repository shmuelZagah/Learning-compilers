import {useEffect, useMemo, useState} from 'react';
import {BuildingOverview} from './components/BuildingOverview';
import {RoomExplorer} from './components/RoomExplorer';
import {SaveSettingsView} from './components/SaveSettingsView';
import {SourcesView} from './components/SourcesView';
import {TopBar, type AppView} from './components/TopBar';
import {loadContent} from './content/loader';
import type {Challenge, LoadedContent} from './content/types';
import {GameView} from './game/GameView';
import type {ResolvedWeakSpot} from './game/weakSpots';
import {
  completeTeachingBlock,
  createSaveStore,
  enqueueWeakSpots,
  exportSaveJson,
  markGuardianCleared,
  markNarrativeSeen,
  markRoomCleared,
  recordChallengeAttempt,
  recordExamAttempt,
  recordLevelResult,
  recordMetGlossaryTerms,
  setRoomLearnSkipped,
  uncompleteTeachingBlock,
  updateSettings,
  type ExamAttemptRecord,
  type GlossaryEntry,
  type SaveSettings,
  type SaveState,
} from './state/saveStore';

export default function App() {
  const saveStore = useMemo(() => createSaveStore(), []);
  const [save, setSave] = useState<SaveState>(() => saveStore.load());
  const [content, setContent] = useState<LoadedContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archiveEnabled, setArchiveEnabled] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);

  const [view, setView] = useState<AppView>('game');
  const [selectedFloor, setSelectedFloor] = useState<number>(0);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadContent({includeArchive: false})
      .then((loaded) => {
        if (active) setContent(loaded);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'שגיאה בטעינת חבילת התוכן.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', save.settings.reducedMotion);
  }, [save.settings.reducedMotion]);

  const persistSave = (next: SaveState) => {
    setSave(next);
    saveStore.save(next);
  };

  const handleToggleArchive = async (enabled: boolean) => {
    setArchiveEnabled(enabled);
    if (!content) return;
    setArchiveLoading(true);
    try {
      const reloaded = await loadContent({includeArchive: enabled});
      setContent(reloaded);
    } finally {
      setArchiveLoading(false);
    }
  };

  const handleToggleTeachingBlock = (tbId: string) => {
    const next = save.completedTeachingBlocks.includes(tbId)
      ? uncompleteTeachingBlock(save, tbId)
      : completeTeachingBlock(save, tbId, 10);
    persistSave(next);
  };

  const handleMarkNarrativeSeen = (floorNumber: number) => {
    setSave((prev) => {
      const next = markNarrativeSeen(prev, floorNumber);
      saveStore.save(next);
      return next;
    });
  };

  const handleCompleteTeachingBlock = (tbId: string) => {
    setSave((prev) => {
      const next = completeTeachingBlock(prev, tbId, 10);
      if (next !== prev) saveStore.save(next);
      return next;
    });
  };

  const handleRecordGlossaryTerms = (entries: Omit<GlossaryEntry, 'metAt'>[]) => {
    setSave((prev) => {
      const next = recordMetGlossaryTerms(prev, entries);
      if (next !== prev) saveStore.save(next);
      return next;
    });
  };

  const handleToggleSkipLearn = (roomId: string, skipped: boolean) => {
    setSave((prev) => {
      const next = setRoomLearnSkipped(prev, roomId, skipped);
      if (next !== prev) saveStore.save(next);
      return next;
    });
  };

  const handleCompleteLevel = (
    levelId: string,
    payload: {stars: 1 | 2 | 3; mistakes: number; timeMs: number; xpReward: number},
  ) => {
    setSave((prev) => {
      const next = recordLevelResult(prev, levelId, {
        stars: payload.stars,
        mistakes: payload.mistakes,
        timeMs: payload.timeMs,
        cleared: true,
        xpReward: payload.xpReward,
      });
      saveStore.save(next);
      return next;
    });
  };

  const handlePassChallenge = (challenge: Challenge, score: number, xpReward = 0) => {
    setSave((prev) => {
      const next = recordChallengeAttempt(prev, challenge.id, {
        score,
        passed: true,
        xpReward,
      });
      saveStore.save(next);
      return next;
    });
  };

  const handleFailChallenge = (
    challenge: Challenge,
    score: number,
    weakSpots: ResolvedWeakSpot[],
  ) => {
    setSave((prev) => {
      let next = recordChallengeAttempt(prev, challenge.id, {
        score,
        passed: false,
      });
      if (weakSpots.length > 0) {
        next = enqueueWeakSpots(next, weakSpots);
      }
      saveStore.save(next);
      return next;
    });
  };

  const handleMarkRoomCleared = (roomId: string) => {
    setSave((prev) => {
      const next = markRoomCleared(prev, roomId);
      if (next !== prev) saveStore.save(next);
      return next;
    });
  };

  const handleMarkGuardianCleared = (floorNumber: number) => {
    setSave((prev) => {
      const next = markGuardianCleared(prev, floorNumber);
      if (next !== prev) saveStore.save(next);
      return next;
    });
  };

  const handleRecordExamAttempt = (
    record: Omit<ExamAttemptRecord, 'id' | 'timestamp'>,
  ) => {
    setSave((prev) => {
      const next = recordExamAttempt(prev, record);
      saveStore.save(next);
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<SaveSettings>) => {
    persistSave(updateSettings(save, patch));
  };

  const handleImportJson = (raw: string): {ok: true} | {ok: false; error: string} => {
    const res = saveStore.importJson(raw);
    if (res.ok) {
      setSave(res.state);
      return {ok: true};
    }
    return {ok: false, error: res.error};
  };

  const handleResetSave = () => {
    const fresh = saveStore.reset();
    setSave(fresh);
  };

  const handleExportSave = () => {
    const payload = exportSaveJson(save);
    const blob = new Blob([payload], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compiler-quest-save-v${save.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenFloor = (floorNumber: number, roomId?: string) => {
    setSelectedFloor(floorNumber);
    const floor = content?.getFloor(floorNumber);
    setSelectedRoomId(roomId ?? floor?.rooms[0]?.room_id ?? null);
    setView('explorer');
  };

  const handleOpenExamFloor = () => {
    if (!content) return;
    setSelectedFloor(content.building.exam_floor.floor);
    setSelectedRoomId(null);
    setView('explorer');
  };

  if (view === 'game') {
    if (error) {
      return (
        <div dir="rtl" className="flex min-h-screen items-center justify-center bg-canvas p-6">
          <div
            role="alert"
            className="max-w-md rounded-xl border border-danger/30 bg-danger-soft p-6 text-sm text-danger"
          >
            שגיאה בטעינת נתוני הקורס: {error}
          </div>
        </div>
      );
    }
    if (!content) {
      return (
        <div dir="rtl" className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-sm text-slate-200">
          טוען חבילת שיעורים ונתוני בניין...
        </div>
      );
    }
    return (
      <GameView
        content={content}
        save={save}
        initialFloor={selectedFloor}
        onFloorChange={setSelectedFloor}
        onMarkNarrativeSeen={handleMarkNarrativeSeen}
        onCompleteTeachingBlock={handleCompleteTeachingBlock}
        onRecordGlossaryTerms={handleRecordGlossaryTerms}
        onToggleSkipLearn={handleToggleSkipLearn}
        onCompleteLevel={handleCompleteLevel}
        onPassChallenge={handlePassChallenge}
        onFailChallenge={handleFailChallenge}
        onRoomCleared={handleMarkRoomCleared}
        onGuardianCleared={handleMarkGuardianCleared}
        onRecordExamAttempt={handleRecordExamAttempt}
        onUpdateSettings={handleUpdateSettings}
        onExportSave={handleExportSave}
        onImportJson={handleImportJson}
        onResetSave={handleResetSave}
        onExitToExplorer={() => setView('overview')}
      />
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-canvas text-ink">
      <TopBar activeView={view} onNavigate={setView} onExportSave={handleExportSave} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger-soft p-6 text-sm text-danger"
          >
            שגיאה בטעינת נתוני הקורס: {error}
          </div>
        ) : !content ? (
          <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
            טוען חבילת שיעורים ונתוני בניין...
          </div>
        ) : (
          <>
            {view === 'overview' && (
              <BuildingOverview
                content={content}
                save={save}
                onOpenFloor={handleOpenFloor}
                onOpenExamFloor={handleOpenExamFloor}
              />
            )}

            {view === 'explorer' && (
              <RoomExplorer
                content={content}
                save={save}
                selectedFloor={selectedFloor}
                selectedRoomId={selectedRoomId}
                onSelectFloor={(f) => {
                  setSelectedFloor(f);
                  const floor = content.getFloor(f);
                  setSelectedRoomId(floor?.rooms[0]?.room_id ?? null);
                }}
                onSelectRoom={setSelectedRoomId}
                onToggleTeachingBlock={handleToggleTeachingBlock}
              />
            )}

            {view === 'sources' && <SourcesView content={content} />}

            {view === 'settings' && (
              <SaveSettingsView
                content={content}
                save={save}
                archiveEnabled={archiveEnabled}
                archiveLoading={archiveLoading}
                onToggleArchive={handleToggleArchive}
                onUpdateSettings={handleUpdateSettings}
                onImportJson={handleImportJson}
                onResetSave={handleResetSave}
                onExportSave={handleExportSave}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
