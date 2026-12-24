import * as React from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface TreeNodeItem {
  id: number;
  label: string;
  meta?: string;
  disabled?: boolean;
  children?: TreeNodeItem[];
}

interface DataTreeProps {
  nodes: TreeNodeItem[];
  mode: 'single' | 'multiple';
  selectedId?: number | null;
  onSelectSingle?: (id: number | null) => void;
  checkedIds?: number[];
  onChangeChecked?: (ids: number[]) => void;
  searchable?: boolean;
  maxHeightClass?: string;
  emptyText?: string;
}

function collectIds(nodes: TreeNodeItem[]): number[] {
  const ids: number[] = [];
  const walk = (list: TreeNodeItem[]) => {
    for (const n of list) {
      ids.push(n.id);
      if (n.children?.length) walk(n.children);
    }
  };
  walk(nodes);
  return ids;
}

function collectDescendantIds(node: TreeNodeItem): number[] {
  const result = [node.id];
  for (const child of node.children ?? []) {
    result.push(...collectDescendantIds(child));
  }
  return result;
}

function filterTree(nodes: TreeNodeItem[], query: string): TreeNodeItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const result: TreeNodeItem[] = [];
  for (const node of nodes) {
    const filteredChildren = node.children ? filterTree(node.children, q) : [];
    const selfMatch =
      node.label.toLowerCase().includes(q) || (node.meta ?? '').toLowerCase().includes(q);
    if (selfMatch || filteredChildren.length > 0) {
      result.push({ ...node, children: filteredChildren });
    }
  }
  return result;
}

export function DataTree({
  nodes,
  mode,
  selectedId = null,
  onSelectSingle,
  checkedIds = [],
  onChangeChecked,
  searchable = true,
  maxHeightClass = 'max-h-72',
  emptyText = 'No items available.',
}: DataTreeProps) {
  const [query, setQuery] = React.useState('');
  const [expanded, setExpanded] = React.useState<Set<number>>(() => new Set(collectIds(nodes)));

  React.useEffect(() => {
    setExpanded((prev) => (prev.size === 0 ? new Set(collectIds(nodes)) : prev));
  }, [nodes]);

  const visibleNodes = React.useMemo(() => filterTree(nodes, query), [nodes, query]);
  const checkedSet = React.useMemo(() => new Set(checkedIds), [checkedIds]);

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getCheckState = (node: TreeNodeItem): boolean | 'indeterminate' => {
    const descendants = collectDescendantIds(node);
    const checkedCount = descendants.filter((id) => checkedSet.has(id)).length;
    if (checkedCount === 0) return false;
    if (checkedCount === descendants.length) return true;
    return 'indeterminate';
  };

  const handleToggleCheck = (node: TreeNodeItem, nextChecked: boolean) => {
    if (!onChangeChecked) return;
    const targetIds = collectDescendantIds(node);
    const nextSet = new Set(checkedIds);
    for (const id of targetIds) {
      if (nextChecked) nextSet.add(id);
      else nextSet.delete(id);
    }
    onChangeChecked(Array.from(nextSet));
  };

  const renderNode = (node: TreeNodeItem, depth: number) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = query.trim().length > 0 || expanded.has(node.id);
    const isSingleSelected = mode === 'single' && selectedId === node.id;

    return (
      <div key={node.id}>
        <div
          className={cn(
            'flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-sm transition-colors',
            !node.disabled && 'hover:bg-muted',
            isSingleSelected && 'bg-primary-subtle text-primary-subtle-foreground font-medium',
            node.disabled && 'opacity-45 cursor-not-allowed',
          )}
          style={{ paddingLeft: `${depth * 18 + 8}px` }}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleExpand(node.id)}
              className="flex h-4 w-4 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="h-4 w-4 shrink-0" />
          )}

          {mode === 'multiple' && (
            <Checkbox
              checked={getCheckState(node)}
              disabled={node.disabled}
              onCheckedChange={(val) => handleToggleCheck(node, Boolean(val))}
            />
          )}

          <button
            type="button"
            disabled={node.disabled}
            onClick={() => {
              if (mode === 'single') {
                onSelectSingle?.(node.id);
              } else if (!node.disabled) {
                const state = getCheckState(node);
                handleToggleCheck(node, state !== true);
              }
            }}
            className="flex flex-1 items-center justify-between gap-2 text-left min-w-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <span className="truncate text-xs">{node.label}</span>
            {node.meta && <span className="text-[11px] font-mono text-muted-foreground shrink-0">{node.meta}</span>}
          </button>
        </div>

        {hasChildren && isExpanded && (
          <div>{node.children!.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {searchable && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tree..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setExpanded(new Set(collectIds(nodes)))}>
            Expand
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setExpanded(new Set())}>
            Collapse
          </Button>
        </div>
      )}

      <div className={cn('overflow-y-auto rounded-md border border-border bg-background p-1', maxHeightClass)}>
        {visibleNodes.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">{emptyText}</div>
        ) : (
          visibleNodes.map((n) => renderNode(n, 0))
        )}
      </div>
    </div>
  );
}
