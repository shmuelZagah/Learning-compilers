import {CheckCircle2} from 'lucide-react';
import type {GameLevel} from '../content/types';
import type {LevelResult} from '../state/saveStore';
import {IsolatedProse} from './BiDiTextView';
import {Ltr} from './Ltr';

export function LevelCard({
  level,
  result,
}: {
  level: GameLevel;
  result?: LevelResult;
}) {
  return (
    <article className="rounded-xl border border-line bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
            <Ltr>{level.id}</Ltr>
            <span aria-hidden="true">·</span>
            <Ltr>{level.renderer}</Ltr>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">רמה {level.difficulty}</span>
          </div>
          <h4 className="text-base font-semibold text-ink">
            <IsolatedProse text={level.title_he} />
          </h4>
        </div>
        {result?.cleared && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-ok shrink-0">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">הושלם ({result.stars}/3)</span>
          </span>
        )}
      </div>

      <p className="text-sm leading-relaxed text-ink-muted">
        <IsolatedProse text={level.goal_he} />
      </p>

      {level.renderer === 'router' && (
        <div className="space-y-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-ink-soft ml-1">תחנות:</span>
            {level.bins.map((bin) => (
              <Ltr key={bin} chip>
                {bin}
              </Ltr>
            ))}
          </div>
          <p className="text-xs text-ink-soft tabular-nums">
            {level.items.length} פריטים לניתוב (מוצגים לבדיקה בסייר זה; משחק אינטראקטיבי יתווסף בשלב המנועים)
          </p>
        </div>
      )}

      {level.renderer === 'cutter' && (
        <div className="space-y-3 border-t border-line pt-3">
          <Ltr block>{level.input}</Ltr>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-line text-ink-soft">
                  <th className="py-1.5 pl-3 text-right font-medium">Token</th>
                  <th className="py-1.5 text-right font-medium">Regex</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {level.rules.map((rule, i) => (
                  <tr key={`${rule.token}-${i}`}>
                    <td className="py-1.5 pl-3">
                      <Ltr>{rule.token}</Ltr>
                    </td>
                    <td className="py-1.5">
                      <Ltr>{rule.regex}</Ltr>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {level.renderer === 'slots' && (
        <div className="space-y-3 border-t border-line pt-3">
          {level.show &&
            Object.entries(level.show).map(([label, lines]) => (
              <div key={label} className="space-y-1">
                <span className="text-xs font-medium text-ink-soft">{label}</span>
                <Ltr block>{lines.join('\n')}</Ltr>
              </div>
            ))}
          <div className="space-y-1.5 text-xs text-ink-muted tabular-nums">
            {level.lines.map((line, i) => (
              <div key={i} className="flex items-center gap-2">
                {'fixed' in line ? (
                  <Ltr chip>{line.fixed}</Ltr>
                ) : (
                  <>
                    <Ltr chip>{line.prefix}</Ltr>
                    <span className="text-ink-soft">({line.options.length} אפשרויות)</span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {level.renderer === 'table' && (
        <div className="space-y-3 border-t border-line pt-3">
          {level.show &&
            Object.entries(level.show).map(([label, lines]) => (
              <div key={label} className="space-y-1">
                <span className="text-xs font-medium text-ink-soft">{label}</span>
                <Ltr block>{lines.join('\n')}</Ltr>
              </div>
            ))}
          <div className="overflow-x-auto rounded-lg border border-line">
            <table dir="ltr" className="ltr-isolate w-full border-collapse text-xs text-left">
              <thead className="bg-surface-subtle">
                <tr className="border-b border-line">
                  <th className="px-3 py-2 font-semibold text-ink">Row</th>
                  {level.columns.map((col) => (
                    <th key={col} className="px-3 py-2 font-semibold text-ink">
                      <Ltr>{col}</Ltr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {level.rows.map((row) => (
                  <tr key={row}>
                    <td className="px-3 py-2 font-medium text-ink">
                      <Ltr>{row}</Ltr>
                    </td>
                    {level.columns.map((col) => (
                      <td key={col} className="px-3 py-2 text-ink-soft">
                        —
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {level.renderer === 'steps' && (
        <div className="space-y-3 border-t border-line pt-3">
          {level.steps[0]?.show &&
            Object.entries(level.steps[0].show).map(([label, lines]) => (
              <div key={label} className="space-y-1">
                <span className="text-xs font-medium text-ink-soft">{label}</span>
                <Ltr block>{lines.join('\n')}</Ltr>
              </div>
            ))}
          <p className="text-xs text-ink-soft tabular-nums">{level.steps.length} צעדים במעקב</p>
        </div>
      )}

      {level.renderer === 'color' && (
        <div className="space-y-3 border-t border-line pt-3">
          {level.code && level.code.length > 0 && <Ltr block>{level.code.join('\n')}</Ltr>}
          <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted tabular-nums">
            <span>
              <Ltr>k = {level.k}</Ltr> רגיסטרים
            </span>
            <span aria-hidden="true">·</span>
            <span>{level.nodes.length} צמתים</span>
            <span aria-hidden="true">·</span>
            <span>{level.edges.length} צלעות</span>
            {level.live_out && level.live_out.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <Ltr>live_out = {`{ ${level.live_out.join(', ')} }`}</Ltr>
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
