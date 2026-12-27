import {GitFork, Hash} from 'lucide-react';
import {Ltr} from '../../components/Ltr';
import type {AstNodeValue} from '../index';

function isOpNode(
  node: AstNodeValue,
): node is {op: string; left: AstNodeValue; right: AstNodeValue} {
  return typeof node === 'object' && node !== null && 'op' in node;
}

const OPS = ['+', '-', '*', '/'];

function NodeEditor({
  node,
  onChange,
  disabled,
  depth = 0,
}: {
  node: AstNodeValue;
  onChange: (next: AstNodeValue) => void;
  disabled?: boolean;
  depth?: number;
}) {
  const isOp = isOpNode(node);

  const toggleKind = () => {
    if (disabled) return;
    if (isOp) {
      onChange(0);
    } else {
      onChange({op: '+', left: node, right: 0});
    }
  };

  return (
    <div
      dir="ltr"
      className={`rounded-xl border p-2.5 ${
        isOp ? 'border-accent/40 bg-accent-soft/20' : 'border-line-strong bg-surface'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {!disabled && depth < 4 && (
          <button
            type="button"
            onClick={toggleKind}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-bold text-ink-soft hover:border-accent hover:text-accent"
            title={isOp ? 'הפוך לעלה (ערך)' : 'פצל לצומת אופרטור'}
          >
            {isOp ? (
              <>
                <Hash className="h-3 w-3" aria-hidden="true" />
                <span>leaf</span>
              </>
            ) : (
              <>
                <GitFork className="h-3 w-3" aria-hidden="true" />
                <span>op</span>
              </>
            )}
          </button>
        )}

        {isOp ? (
          <select
            value={node.op}
            disabled={disabled}
            onChange={(e) => onChange({...node, op: e.target.value})}
            aria-label="אופרטור"
            className="rounded-lg border border-accent bg-surface px-2.5 py-1 font-mono text-sm font-bold text-accent focus:outline-none"
          >
            {OPS.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            disabled={disabled}
            value={String(node)}
            onChange={(e) => {
              const raw = e.target.value.trim();
              const num = Number(raw);
              onChange(raw !== '' && Number.isFinite(num) ? num : raw);
            }}
            aria-label="ערך עלה"
            className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1 text-center font-mono text-sm font-bold text-ink focus:border-accent focus:outline-none"
          />
        )}
      </div>

      {isOp && (
        <div className="mt-2.5 grid grid-cols-1 gap-2 border-l-2 border-accent/30 pl-3 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="text-[10px] font-mono font-bold text-ink-soft">left</div>
            <NodeEditor
              node={node.left}
              disabled={disabled}
              depth={depth + 1}
              onChange={(left) => onChange({...node, left})}
            />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-mono font-bold text-ink-soft">right</div>
            <NodeEditor
              node={node.right}
              disabled={disabled}
              depth={depth + 1}
              onChange={(right) => onChange({...node, right})}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface PositionedNode {
  label: string;
  isOp: boolean;
  x: number;
  y: number;
  children: PositionedNode[];
}

function layoutTree(node: AstNodeValue, depth = 0, xStart = 0): {item: PositionedNode; width: number} {
  if (!isOpNode(node)) {
    return {
      item: {label: String(node), isOp: false, x: xStart + 28, y: 28 + depth * 56, children: []},
      width: 56,
    };
  }
  const left = layoutTree(node.left, depth + 1, xStart);
  const right = layoutTree(node.right, depth + 1, xStart + left.width + 16);
  const totalWidth = left.width + 16 + right.width;
  const cx = (left.item.x + right.item.x) / 2;
  return {
    item: {
      label: node.op,
      isOp: true,
      x: cx,
      y: 28 + depth * 56,
      children: [left.item, right.item],
    },
    width: totalWidth,
  };
}

function getTreeDepth(node: AstNodeValue): number {
  if (!isOpNode(node)) return 1;
  return 1 + Math.max(getTreeDepth(node.left), getTreeDepth(node.right));
}

function renderSvgTree(item: PositionedNode, keyPrefix = 'n') {
  return (
    <g key={keyPrefix}>
      {item.children.map((ch, idx) => (
        <line
          key={`${keyPrefix}-e-${idx}`}
          x1={item.x}
          y1={item.y}
          x2={ch.x}
          y2={ch.y}
          stroke="#64748b"
          strokeWidth={2}
        />
      ))}
      {item.children.map((ch, idx) => renderSvgTree(ch, `${keyPrefix}-${idx}`))}
      <circle
        cx={item.x}
        cy={item.y}
        r={18}
        fill={item.isOp ? '#dbeafe' : '#ffffff'}
        stroke={item.isOp ? '#1d4ed8' : '#334155'}
        strokeWidth={2}
      />
      <text
        x={item.x}
        y={item.y + 5}
        textAnchor="middle"
        fontFamily="monospace"
        fontSize="13"
        fontWeight="700"
        fill={item.isOp ? '#1e3a8a' : '#0f172a'}
      >
        {item.label}
      </text>
    </g>
  );
}

export function AstTreeBuilderWidget({
  value,
  onChange,
  disabled = false,
}: {
  value: AstNodeValue;
  onChange: (next: AstNodeValue) => void;
  disabled?: boolean;
}) {
  const {item, width} = layoutTree(value);
  const depth = getTreeDepth(value);
  const svgW = Math.max(220, width + 20);
  const svgH = Math.max(110, depth * 56 + 16);

  return (
    <div dir="rtl" className="space-y-4">
      <div className="text-xs text-ink-muted">
        בנו את עץ ה־<Ltr>AST</Ltr>: לחצו על <Ltr>op</Ltr> לפיצול צומת לאופרטור בינארי, או על <Ltr>leaf</Ltr> להפיכה לערך עלה.
      </div>

      {/* Live SVG tree preview */}
      <div dir="ltr" className="overflow-x-auto rounded-xl border border-line bg-slate-50 p-3">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="mx-auto h-auto max-h-[220px] w-auto min-w-[200px]">
          {renderSvgTree(item)}
        </svg>
      </div>

      {/* Structural editor */}
      <NodeEditor node={value} onChange={onChange} disabled={disabled} />
    </div>
  );
}
