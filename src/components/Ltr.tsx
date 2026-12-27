import type {ReactNode} from 'react';

export interface LtrProps {
  children: ReactNode;
  block?: boolean;
  chip?: boolean;
  className?: string;
  as?: 'span' | 'code' | 'pre' | 'div' | 'td' | 'th';
  title?: string;
  'data-testid'?: string;
}

/**
 * Reusable LTR-isolated wrapper for English compiler terms, code, grammars,
 * regex, IR, table cells, graph labels, and technical symbols (->, ε, $, •, Φ,
 * brackets, minus signs) inside the global Hebrew RTL interface.
 */
export function Ltr({
  children,
  block = false,
  chip = false,
  className = '',
  as,
  title,
  'data-testid': testId,
}: LtrProps) {
  const Tag = as ?? (block ? 'pre' : 'span');

  const baseClass = block
    ? 'ltr-isolate block w-full overflow-x-auto rounded-lg border border-line bg-surface-subtle px-4 py-3 text-left text-[13px] leading-relaxed text-ink whitespace-pre-wrap break-words'
    : chip
      ? 'ltr-isolate inline-block rounded border border-line bg-surface-subtle px-1.5 py-0.5 text-[12px] leading-tight text-ink align-baseline whitespace-nowrap'
      : 'ltr-isolate inline text-left align-baseline';

  return (
    <Tag
      dir="ltr"
      title={title}
      data-testid={testId}
      className={className ? `${baseClass} ${className}` : baseClass}
    >
      {children}
    </Tag>
  );
}
