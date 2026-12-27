import type {BiDiText} from '../content/types';
import {Ltr} from './Ltr';

export interface TextSegment {
  text: string;
  isLtr: boolean;
}

// Characters that belong inside an LTR technical run (Latin, digits, compiler symbols,
// operators, brackets, punctuation that can appear inside expressions/lists).
const LTR_RUN_CHAR_RE =
  /[A-Za-z0-9_.'"`+\-*/:;<>=!?@#$%&\\^~|ε•Φαβγδλσ∑∏∩∪⋂⋃∅∈∉∉∋⊆⊂⇒→←↔≤≥≠×÷()[\]{}, \t]/;
const STRONG_LTR_RE = /[A-Za-zε•Φαβγδλσ∩∪⋂⋃∅∈∉∋⊆⊂⇒→←↔]|->|=>/;
const CONTAINS_DIGITS_ONLY_RE = /^[\d\s.,:;()\-+/–—]+$/;

function countChar(str: string, ch: string): number {
  let n = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === ch) n += 1;
  }
  return n;
}

const MATCHING_CLOSE: Record<string, string> = {'(': ')', '[': ']', '{': '}'};
const MATCHING_OPEN: Record<string, string> = {')': '(', ']': '[', '}': '{'};

function trimRunBoundaries(text: string, start: number, end: number): [number, number] {
  let s = start;
  let e = end;

  // Trim leading/trailing whitespace
  while (s < e && (text[s] === ' ' || text[s] === '\t')) s += 1;
  while (e > s && (text[e - 1] === ' ' || text[e - 1] === '\t')) e -= 1;

  // Trim leading Hebrew-prose punctuation that shouldn't start an LTR span
  while (s < e && ',;:.'.includes(text[s]!)) s += 1;

  // Trim trailing sentence punctuation unless preceded by a symbol that meaningfully ends with it
  while (e > s && ',;:.'.includes(text[e - 1]!)) e -= 1;

  // Re-trim whitespace after punctuation trim
  while (s < e && (text[s] === ' ' || text[s] === '\t')) s += 1;
  while (e > s && (text[e - 1] === ' ' || text[e - 1] === '\t')) e -= 1;

  // Keep leading/trailing brackets balanced so Hebrew parentheticals like
  // "(Lexical Analysis)" or "LL(1) (שבוע 4)" never grab an orphan ")" or "(".
  let changed = true;
  while (changed && s < e) {
    changed = false;
    const slice = text.slice(s, e);
    const last = slice[slice.length - 1]!;
    if (last in MATCHING_OPEN) {
      const open = MATCHING_OPEN[last]!;
      if (countChar(slice, last) > countChar(slice, open)) {
        e -= 1;
        while (e > s && (text[e - 1] === ' ' || text[e - 1] === '\t')) e -= 1;
        while (e > s && ',;:.'.includes(text[e - 1]!)) e -= 1;
        changed = true;
        continue;
      }
    }
    if (last in MATCHING_CLOSE) {
      const close = MATCHING_CLOSE[last]!;
      if (countChar(slice, last) > countChar(slice, close)) {
        e -= 1;
        while (e > s && (text[e - 1] === ' ' || text[e - 1] === '\t')) e -= 1;
        while (e > s && ',;:.'.includes(text[e - 1]!)) e -= 1;
        changed = true;
        continue;
      }
    }
    const first = slice[0]!;
    if (first in MATCHING_CLOSE) {
      const close = MATCHING_CLOSE[first]!;
      if (countChar(slice, first) > countChar(slice, close)) {
        s += 1;
        while (s < e && (text[s] === ' ' || text[s] === '\t')) s += 1;
        while (s < e && ',;:.'.includes(text[s]!)) s += 1;
        changed = true;
        continue;
      }
    }
    if (first in MATCHING_OPEN) {
      const open = MATCHING_OPEN[first]!;
      if (countChar(slice, first) > countChar(slice, open)) {
        s += 1;
        while (s < e && (text[s] === ' ' || text[s] === '\t')) s += 1;
        while (s < e && ',;:.'.includes(text[s]!)) s += 1;
        changed = true;
        continue;
      }
    }
    // Strip a pair of outer parens ONLY when the whole slice is enclosed in them
    // e.g. "(Lexical Analysis)" -> keep inner "Lexical Analysis" LTR, let outer parens match RTL sentence
    if (first === '(' && last === ')') {
      let depth = 0;
      let wrapsWhole = true;
      for (let i = 0; i < slice.length; i += 1) {
        if (slice[i] === '(') depth += 1;
        else if (slice[i] === ')') depth -= 1;
        if (depth === 0 && i < slice.length - 1) {
          wrapsWhole = false;
          break;
        }
      }
      if (wrapsWhole) {
        s += 1;
        e -= 1;
        changed = true;
      }
    }
    // Trim dangling hyphens attached to Hebrew prefixes like "ו-"
    const updated = text.slice(s, e);
    if (updated.endsWith('-') || updated.endsWith('–') || updated.endsWith('—')) {
      e -= 1;
      changed = true;
    }
  }

  return [s, e];
}

/**
 * Splits a Hebrew+English mixed string into RTL prose segments and maximal
 * contiguous LTR runs so multi-word English phrases ("Lexical Analysis",
 * "Recursive-Descent Parsing"), rules ("Nullable -> FIRST -> FOLLOW",
 * "S -> A d ; A -> B C ; B -> b | ε"), symbols (ε, $, •, Φ), brackets, and
 * minus signs stay intact in a single dir="ltr" isolate span.
 */
export function segmentBiDiText(text: string, _enTerms: string[] = []): TextSegment[] {
  if (!text) return [];

  const segments: TextSegment[] = [];
  let cursor = 0;
  let i = 0;

  while (i < text.length) {
    if (!LTR_RUN_CHAR_RE.test(text[i]!)) {
      i += 1;
      continue;
    }

    const runStart = i;
    while (i < text.length && LTR_RUN_CHAR_RE.test(text[i]!)) {
      i += 1;
    }
    const runEnd = i;

    const [trimmedStart, trimmedEnd] = trimRunBoundaries(text, runStart, runEnd);
    if (trimmedStart >= trimmedEnd) {
      continue;
    }

    const candidate = text.slice(trimmedStart, trimmedEnd);

    // Only isolate as LTR if it actually contains Latin letters or technical symbols
    // (pure numbers/dates inside Hebrew prose flow naturally in RTL).
    if (!STRONG_LTR_RE.test(candidate) || CONTAINS_DIGITS_ONLY_RE.test(candidate)) {
      continue;
    }

    if (trimmedStart > cursor) {
      segments.push({text: text.slice(cursor, trimmedStart), isLtr: false});
    }
    segments.push({text: candidate, isLtr: true});
    cursor = trimmedEnd;
  }

  if (cursor < text.length) {
    segments.push({text: text.slice(cursor), isLtr: false});
  }

  return segments;
}

export function IsolatedProse({
  text,
  enTerms,
  className = '',
  ltrClassName = '',
}: {
  text: string;
  enTerms?: string[];
  className?: string;
  ltrClassName?: string;
}) {
  const segments = segmentBiDiText(text, enTerms);
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.isLtr ? (
          <Ltr
            key={i}
            className={`px-[0.08em] text-[0.94em] ${seg.text.length <= 24 ? 'whitespace-nowrap' : ''} ${ltrClassName}`}
          >
            {seg.text}
          </Ltr>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

export function BiDiTextView({
  value,
  showTerms = true,
  className = '',
}: {
  value: BiDiText;
  showTerms?: boolean;
  className?: string;
}) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      <p className="text-[15px] leading-relaxed text-ink">
        <IsolatedProse text={value.he} enTerms={value.en_terms} />
      </p>
      {value.ltr_block && <Ltr block>{value.ltr_block}</Ltr>}
      {showTerms && value.en_terms.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="מונחים באנגלית">
          {value.en_terms.map((term, idx) => (
            <Ltr key={`${term}-${idx}`} chip>
              {term}
            </Ltr>
          ))}
        </div>
      )}
    </div>
  );
}
