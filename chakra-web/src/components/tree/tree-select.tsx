import * as React from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DataTree, type TreeNodeItem } from '@/components/tree/data-tree';
import { cn } from '@/lib/utils';

interface TreeSelectProps {
  nodes: TreeNodeItem[];
  value: number | null;
  onChange: (value: number | null) => void;
  placeholder?: string;
  allowClear?: boolean;
  className?: string;
}

function findLabel(nodes: TreeNodeItem[], id: number | null): string | null {
  if (id === null) return null;
  for (const n of nodes) {
    if (n.id === id) return n.label;
    if (n.children?.length) {
      const hit = findLabel(n.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

export function TreeSelect({
  nodes,
  value,
  onChange,
  placeholder = 'Root level (no parent)',
  allowClear = true,
  className,
}: TreeSelectProps) {
  const [open, setOpen] = React.useState(false);
  const selectedLabel = React.useMemo(() => findLabel(nodes, value), [nodes, value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer',
            className,
          )}
        >
          <span className={cn('truncate', !selectedLabel && 'text-muted-foreground')}>
            {selectedLabel ?? placeholder}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {allowClear && value !== null && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    onChange(null);
                  }
                }}
                className="rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </div>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align="start">
        <DataTree
          nodes={nodes}
          mode="single"
          selectedId={value}
          maxHeightClass="max-h-60"
          onSelectSingle={(id) => {
            onChange(id);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
