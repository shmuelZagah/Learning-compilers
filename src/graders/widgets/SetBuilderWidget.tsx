import {useMemo, useState, type DragEvent} from 'react';
import {Plus, RotateCcw, X} from 'lucide-react';
import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';
import {parseSetMapMetadata, shuffleItems} from '../index';

export function SetBuilderWidget({
  challenge,
  value,
  onChange,
  wrongKeys = [],
  disabled = false,
  shuffleSeed = 1,
}: {
  challenge: Challenge;
  value: Record<string, string[]>;
  onChange: (next: Record<string, string[]>) => void;
  wrongKeys?: string[];
  disabled?: boolean;
  shuffleSeed?: number;
}) {
  const meta = useMemo(() => parseSetMapMetadata(challenge), [challenge]);
  const poolItems = useMemo(
    () => (meta.hasExplicitItems ? shuffleItems(meta.items, shuffleSeed) : []),
    [meta.hasExplicitItems, meta.items, shuffleSeed],
  );

  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState('');
  const [activeKey, setActiveKey] = useState<string>(() => meta.keys[0] ?? '');

  const addItemToKey = (key: string, item: string) => {
    if (disabled) return;
    const clean = item.trim();
    if (!clean) return;
    const current = value[key] ?? [];
    if (!meta.orderSensitive && current.includes(clean)) return;
    onChange({...value, [key]: [...current, clean]});
  };

  const removeItemFromKey = (key: string, idx: number) => {
    if (disabled) return;
    const current = value[key] ?? [];
    onChange({...value, [key]: current.filter((_, i) => i !== idx)});
  };

  const handleDropOnKey = (key: string, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const chip = e.dataTransfer.getData('text/plain');
    if (chip) addItemToKey(key, chip);
  };

  const handleAddCustom = () => {
    const clean = customInput.trim();
    const target = activeKey || meta.keys[0];
    if (!clean || !target) return;
    addItemToKey(target, clean);
    setCustomInput('');
  };

  const handleClearAll = () => {
    if (disabled) return;
    onChange({});
    setSelectedChip(null);
  };

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>
          {meta.hasExplicitItems
            ? 'גררו פריטים מהבנק אל הקבוצה המתאימה (או לחצו על פריט ואז על קבוצה).'
            : 'הוסיפו ערכים לכל קבוצה (הקלידו ערך או לחצו על קבוצה לעריכה; קבוצה ריקה נשארת ריקה).'}
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>נקה הכול</span>
          </button>
        )}
      </div>

      {/* Explicit draggable item pool */}
      {meta.hasExplicitItems && (
        <section
          aria-label="פריטים זמינים לגרירה"
          className="rounded-xl border border-line-strong bg-surface-subtle/60 p-3"
        >
          <div className="mb-2 text-[11px] font-bold text-ink-soft">פריטים זמינים:</div>
          <div dir="ltr" className="flex flex-wrap gap-2">
            {poolItems.map((item) => {
              const isSelected = selectedChip === item;
              return (
                <button
                  key={item}
                  type="button"
                  draggable={!disabled}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', item)}
                  onClick={() => setSelectedChip((prev) => (prev === item ? null : item))}
                  disabled={disabled}
                  aria-pressed={isSelected}
                  className={`cursor-grab rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors active:cursor-grabbing disabled:cursor-not-allowed ${
                    isSelected
                      ? 'border-accent bg-accent text-white shadow-xs'
                      : 'border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-soft/50'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick value adder (for challenges without an explicit items: line) */}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3">
          <select
            value={activeKey || meta.keys[0] || ''}
            onChange={(e) => setActiveKey(e.target.value)}
            aria-label="בחר קבוצת יעד"
            dir="ltr"
            className="rounded-lg border border-line-strong bg-surface-subtle px-2.5 py-1.5 font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
          >
            {meta.keys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            dir="ltr"
            placeholder={`ערך (למשל ${meta.epsilonSymbol} או ${meta.eofSymbol})`}
            aria-label="הקלד ערך להוספה לקבוצה"
            className="min-w-[160px] flex-1 rounded-lg border border-line-strong bg-surface px-3 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddCustom}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>הוסף</span>
          </button>
          <button
            type="button"
            onClick={() => addItemToKey(activeKey || meta.keys[0], meta.epsilonSymbol)}
            className="cursor-pointer rounded-lg border border-line-strong bg-surface-subtle px-2.5 py-1.5 font-mono text-xs font-bold text-ink hover:border-accent"
            title="הוסף אפסילון"
          >
            {meta.epsilonSymbol}
          </button>
          <button
            type="button"
            onClick={() => addItemToKey(activeKey || meta.keys[0], meta.eofSymbol)}
            className="cursor-pointer rounded-lg border border-line-strong bg-surface-subtle px-2.5 py-1.5 font-mono text-xs font-bold text-ink hover:border-accent"
            title="הוסף סוף קלט"
          >
            {meta.eofSymbol}
          </button>
        </div>
      )}

      {/* Named buckets */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {meta.keys.map((key) => {
          const items = value[key] ?? [];
          const isWrong = wrongKeys.includes(key);
          return (
            <div
              key={key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnKey(key, e)}
              onClick={() => {
                if (selectedChip) addItemToKey(key, selectedChip);
                setActiveKey(key);
              }}
              className={`min-h-[88px] rounded-xl border-2 p-3 transition-colors ${
                isWrong
                  ? 'border-danger bg-danger-soft/50'
                  : selectedChip
                    ? 'cursor-pointer border-accent/60 border-dashed bg-accent-soft/25 hover:bg-accent-soft/50'
                    : activeKey === key
                      ? 'border-accent/45 bg-surface'
                      : 'border-line-strong bg-surface'
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <Ltr className="text-xs font-bold text-ink">{key}</Ltr>
                <span className="text-[11px] font-mono text-ink-soft tabular-nums">
                  {items.length}
                </span>
              </div>
              {items.length === 0 ? (
                <div className="text-xs text-ink-soft">
                  {selectedChip ? 'לחץ כאן להוספת הפריט הנבחר' : 'ריק (∅)'}
                </div>
              ) : (
                <div dir="ltr" className="flex flex-wrap gap-1.5">
                  {items.map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-md border border-accent/35 bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent"
                    >
                      <span>{item}</span>
                      {!disabled && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeItemFromKey(key, idx);
                          }}
                          aria-label={`הסר ${item} מתוך ${key}`}
                          className="cursor-pointer rounded p-0.5 hover:bg-accent/20"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
