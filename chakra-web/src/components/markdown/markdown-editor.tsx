import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bold,
  Code,
  Columns2,
  Eye,
  FileCode2,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  PenLine,
  Quote,
  Strikethrough,
  Table2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type EditorMode = 'write' | 'split' | 'preview';

interface MarkdownEditorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  minHeightClass?: string;
  previewMaxHeightClass?: string;
}

interface ToolbarAction {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  apply: (
    value: string,
    start: number,
    end: number,
  ) => { nextValue: string; selectionStart: number; selectionEnd: number };
}

function wrapSelection(
  value: string,
  start: number,
  end: number,
  prefix: string,
  suffix: string,
  placeholder: string,
) {
  const selected = value.slice(start, end) || placeholder;
  const nextValue = value.slice(0, start) + prefix + selected + suffix + value.slice(end);
  const selectionStart = start + prefix.length;
  return {
    nextValue,
    selectionStart,
    selectionEnd: selectionStart + selected.length,
  };
}

function prefixLine(value: string, start: number, end: number, prefix: string, placeholder: string) {
  const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const rawSelected = value.slice(start, end);
  if (rawSelected.includes('\n')) {
    const prefixed = rawSelected
      .split('\n')
      .map((line) => `${prefix}${line}`)
      .join('\n');
    return {
      nextValue: value.slice(0, start) + prefixed + value.slice(end),
      selectionStart: start,
      selectionEnd: start + prefixed.length,
    };
  }

  const insertText = rawSelected || placeholder;
  const needsLeadingNewline = start > lineStart && value.slice(lineStart, start).trim().length > 0;
  const lead = needsLeadingNewline ? '\n' : '';
  const inserted = `${lead}${prefix}${insertText}`;
  return {
    nextValue: value.slice(0, start) + inserted + value.slice(end),
    selectionStart: start + lead.length + prefix.length,
    selectionEnd: start + lead.length + prefix.length + insertText.length,
  };
}

function insertBlock(value: string, start: number, end: number, block: string) {
  const prefix = start > 0 && value[start - 1] !== '\n' ? '\n\n' : '';
  const suffix = end < value.length && value[end] !== '\n' ? '\n\n' : '';
  const nextValue = value.slice(0, start) + prefix + block + suffix + value.slice(end);
  const caret = start + prefix.length + block.length;
  return { nextValue, selectionStart: caret, selectionEnd: caret };
}

const TOOLBAR_ACTIONS: ToolbarAction[] = [
  {
    id: 'heading',
    label: 'Heading',
    icon: Heading2,
    apply: (v, s, e) => prefixLine(v, s, e, '## ', 'Heading'),
  },
  {
    id: 'bold',
    label: 'Bold',
    icon: Bold,
    apply: (v, s, e) => wrapSelection(v, s, e, '**', '**', 'bold text'),
  },
  {
    id: 'italic',
    label: 'Italic',
    icon: Italic,
    apply: (v, s, e) => wrapSelection(v, s, e, '*', '*', 'italic text'),
  },
  {
    id: 'strike',
    label: 'Strikethrough',
    icon: Strikethrough,
    apply: (v, s, e) => wrapSelection(v, s, e, '~~', '~~', 'text'),
  },
  {
    id: 'inline-code',
    label: 'Inline Code',
    icon: Code,
    apply: (v, s, e) => wrapSelection(v, s, e, '`', '`', 'code'),
  },
  {
    id: 'code-block',
    label: 'Code Block',
    icon: FileCode2,
    apply: (v, s, e) => wrapSelection(v, s, e, '\n```ts\n', '\n```\n', '// code'),
  },
  {
    id: 'quote',
    label: 'Blockquote',
    icon: Quote,
    apply: (v, s, e) => prefixLine(v, s, e, '> ', 'Quote'),
  },
  {
    id: 'ul',
    label: 'Bullet List',
    icon: List,
    apply: (v, s, e) => prefixLine(v, s, e, '- ', 'List item'),
  },
  {
    id: 'ol',
    label: 'Numbered List',
    icon: ListOrdered,
    apply: (v, s, e) => prefixLine(v, s, e, '1. ', 'List item'),
  },
  {
    id: 'link',
    label: 'Link',
    icon: Link2,
    apply: (v, s, e) => wrapSelection(v, s, e, '[', '](https://example.com)', 'link text'),
  },
  {
    id: 'image',
    label: 'Image',
    icon: ImageIcon,
    apply: (v, s, e) => wrapSelection(v, s, e, '![', '](https://example.com/image.png)', 'alt text'),
  },
  {
    id: 'table',
    label: 'Table',
    icon: Table2,
    apply: (v, s, e) =>
      insertBlock(v, s, e, '| Column 1 | Column 2 |\n| --- | --- |\n| Value 1 | Value 2 |'),
  },
  {
    id: 'hr',
    label: 'Horizontal Rule',
    icon: Minus,
    apply: (v, s, e) => insertBlock(v, s, e, '---'),
  },
];

const MARKDOWN_COMPONENTS: React.ComponentProps<typeof ReactMarkdown>['components'] = {
  h1: ({ children }) => <h1 className="mb-3 mt-5 border-b border-border pb-1.5 text-xl font-bold tracking-tight first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mb-2.5 mt-5 border-b border-border/70 pb-1 text-lg font-semibold tracking-tight first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-2 mt-4 text-base font-semibold first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="mb-3 text-sm leading-relaxed text-foreground last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5 text-sm">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5 text-sm">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-primary/70 bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-border" />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="text-primary underline underline-offset-2"
    >
      {children}
    </a>
  ),
  img: ({ src, alt }) => (
    <img src={src} alt={alt ?? ''} className="my-3 max-h-80 max-w-full rounded-md border border-border object-contain" />
  ),
  code: ({ className, children }) => {
    const isBlock = Boolean(className?.includes('language-'));
    if (isBlock) {
      return <code className={cn('font-mono text-xs leading-relaxed', className)}>{children}</code>;
    }
    return (
      <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-md border border-border bg-muted/60 p-3 font-mono text-xs leading-relaxed">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-md border border-border">
      <table className="w-full border-collapse text-left text-xs">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/60">{children}</thead>,
  th: ({ children }) => <th className="border-b border-border px-2.5 py-1.5 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b border-border/60 px-2.5 py-1.5">{children}</td>,
};

export function MarkdownEditor({
  id,
  value,
  onChange,
  placeholder = '# Write article content in Markdown...',
  className,
  minHeightClass = 'min-h-[340px]',
  previewMaxHeightClass,
}: MarkdownEditorProps) {
  const [mode, setMode] = React.useState<EditorMode>(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches ? 'split' : 'write',
  );
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const estimatedMinutes = value.trim() ? Math.max(1, Math.ceil(value.length / 350)) : 0;

  const handleAction = (action: ToolbarAction) => {
    const el = textareaRef.current;
    if (!el) return;
    if (mode === 'preview') {
      setMode('split');
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const result = action.apply(value, start, end);
    onChange(result.nextValue);

    requestAnimationFrame(() => {
      const current = textareaRef.current;
      if (!current) return;
      current.focus();
      current.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  return (
    <div className={cn('overflow-hidden rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring', className)}>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-2 py-1.5">
        <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-0.5 overflow-x-auto md:flex-wrap">
          {TOOLBAR_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                title={action.label}
                aria-label={action.label}
                onClick={() => handleAction(action)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-background hover:text-foreground cursor-pointer"
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>

        <div className="inline-flex shrink-0 items-center rounded-md border border-border bg-background p-0.5">
          {(
            [
              { key: 'write', label: 'Write', icon: PenLine, className: '' },
              { key: 'split', label: 'Split', icon: Columns2, className: 'hidden md:inline-flex' },
              { key: 'preview', label: 'Preview', icon: Eye, className: '' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mode === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => setMode(item.key)}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  item.className,
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor & Live Preview */}
      <div className={cn('grid', mode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1')}>
        {mode !== 'preview' && (
          <textarea
            id={id}
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            spellCheck={false}
            className={cn(
              'w-full resize-y bg-background p-3.5 font-mono text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none md:text-xs',
              mode === 'split' && 'border-b border-border md:border-b-0 md:border-r',
              minHeightClass,
            )}
          />
        )}

        {mode !== 'write' && (
          <div
            className={cn(
              'overflow-y-auto bg-card p-4',
              minHeightClass,
              mode === 'split' && previewMaxHeightClass,
            )}
          >
            {value.trim() ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
                {value}
              </ReactMarkdown>
            ) : (
              <p className="text-xs text-muted-foreground">Live Markdown preview appears here...</p>
            )}
          </div>
        )}
      </div>

      {/* Footer stats */}
      <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/30 px-3 py-1 text-[11px] text-muted-foreground">
        <span className="truncate">
          <span className="hidden sm:inline">GitHub Flavored </span>Markdown<span className="hidden sm:inline"> supported</span>
        </span>
        <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">
          {value.length} chars · ~{estimatedMinutes} min read
        </span>
      </div>
    </div>
  );
}
