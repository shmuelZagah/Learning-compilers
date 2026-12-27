import {describe, expect, it} from 'vitest';
import {segmentBiDiText} from './BiDiTextView';

describe('segmentBiDiText', () => {
  it('keeps multi-word English phrases and balanced parentheses intact', () => {
    const cases: [string, string[]][] = [
      ['קומת הכניסה: מה זה מהדר (Introduction)', ['Introduction']],
      ['ניתוח מילולי (Lexical Analysis)', ['Lexical Analysis']],
      [
        'ניתוח תחבירי ו־Recursive-Descent Parsing (שבוע 3 בסילבוס 151131)',
        ['Recursive-Descent Parsing'],
      ],
      ['ניתוח תחבירי מונחה-טבלאות: LL(1) (שבוע 4 בסילבוס 151131)', ['LL(1)']],
      [
        'שלשלת החישוב: Nullable -> FIRST -> FOLLOW',
        ['Nullable -> FIRST -> FOLLOW'],
      ],
      [
        'דוגמה פתורה: S -> A d ; A -> B C ; B -> b | ε ; C -> c | ε',
        ['S -> A d ; A -> B C ; B -> b | ε ; C -> c | ε'],
      ],
    ];

    for (const [input, expectedLtr] of cases) {
      const segments = segmentBiDiText(input);
      expect(segments.map((s) => s.text).join('')).toBe(input);
      expect(segments.filter((s) => s.isLtr).map((s) => s.text)).toEqual(expectedLtr);
    }
  });

  it('isolates arrows, epsilon, $, dot, phi, brackets, minus signs, and English terms', () => {
    const text = 'כלל S -> A d מחזיר ε, $, • ופונקציית Φ וגם FIRST(A) ו-x - 1.';
    const segments = segmentBiDiText(text, ['FIRST(A)', 'S -> A d']);
    const ltrText = segments
      .filter((s) => s.isLtr)
      .map((s) => s.text)
      .join(' ');

    expect(ltrText).toContain('S -> A d');
    expect(ltrText).toContain('ε');
    expect(ltrText).toContain('$');
    expect(ltrText).toContain('•');
    expect(ltrText).toContain('Φ');
    expect(ltrText).toContain('FIRST(A)');
    expect(ltrText).toContain('x - 1');
    expect(segments.map((s) => s.text).join('')).toBe(text);
  });
});
