import {useState} from 'react';
import type {Checkpoint} from './kit';

/** A question asked between scenes; the lesson continues only after a correct answer. */
export function CheckpointCard({checkpoint, onPass}: {checkpoint: Checkpoint; onPass: () => void}) {
  const [picked, setPicked] = useState<number | null>(null);
  const solved = picked === checkpoint.correct;
  return (
    <div dir="rtl" className="rounded-xl border-2 border-sky-400 bg-slate-900 p-4 text-slate-100">
      <p className="mb-3 text-sm font-bold">
        <bdi>{checkpoint.questionHe}</bdi>
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {checkpoint.options.map((option, i) => (
          <button
            key={option}
            type="button"
            disabled={solved}
            onClick={() => setPicked(i)}
            className={`cursor-pointer rounded-lg border p-2 text-sm ${
              picked !== i
                ? 'border-slate-600 bg-slate-800 hover:border-sky-300'
                : solved
                  ? 'border-emerald-400 bg-emerald-900'
                  : 'border-rose-400 bg-rose-950'
            }`}
          >
            <bdi>{option}</bdi>
          </button>
        ))}
      </div>
      {picked !== null && !solved && <p className="mt-2 text-sm text-rose-300">לא בדיוק. נסו שוב.</p>}
      {solved && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-emerald-300">
            <bdi>{checkpoint.explainHe}</bdi>
          </p>
          <button type="button" onClick={onPass} className="cursor-pointer rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950">
            ממשיכים
          </button>
        </div>
      )}
    </div>
  );
}
