import { useState } from 'react';
import { Block, BlockType, BLOCK_LABELS, createDefaultBlock } from './types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  GripVertical, Plus, Trash2, ChevronUp, ChevronDown, Copy,
  Heading, Type, Image, Video, Quote, Table, Columns2, Space, Minus,
  Monitor, ListCollapse, List, MousePointerClick, Mail
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EditBlock } from './EditBlock';

const ICON_MAP: Record<string, any> = {
  Heading, Type, Image, Video, Quote, Table, Columns: Columns2, Space,
  Minus, Monitor, ListCollapse, List, MousePointerClick, Mail,
};

interface BlockEditorProps {
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
  isRTL: boolean;
  dir?: 'ltr' | 'rtl';
}

export function BlockEditor({ blocks, onChange, isRTL, dir = 'ltr' }: BlockEditorProps) {
  const [addMenuOpen, setAddMenuOpen] = useState<number | null>(null);

  const addBlock = (type: BlockType, index: number) => {
    const newBlock = createDefaultBlock(type);
    const updated = [...blocks];
    updated.splice(index, 0, newBlock);
    onChange(updated);
    setAddMenuOpen(null);
  };

  const updateBlock = (id: string, data: Record<string, any>) => {
    onChange(blocks.map(b => b.id === id ? { ...b, data } : b));
  };

  const removeBlock = (id: string) => {
    onChange(blocks.filter(b => b.id !== id));
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= blocks.length) return;
    const updated = [...blocks];
    [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
    onChange(updated);
  };

  const duplicateBlock = (index: number) => {
    const block = blocks[index];
    const newBlock = { ...block, id: crypto.randomUUID(), data: { ...block.data } };
    const updated = [...blocks];
    updated.splice(index + 1, 0, newBlock);
    onChange(updated);
  };

  const blockTypes = Object.entries(BLOCK_LABELS);

  const AddBlockButton = ({ index }: { index: number }) => (
    <Popover open={addMenuOpen === index} onOpenChange={(open) => setAddMenuOpen(open ? index : null)}>
      <PopoverTrigger asChild>
        <div className="flex items-center justify-center py-1 group cursor-pointer">
          <div className="flex-1 h-px bg-border group-hover:bg-primary/30 transition-colors" />
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs text-muted-foreground hover:text-primary mx-2"
          >
            <Plus className="h-3 w-3 me-1" />
            {isRTL ? 'إضافة كتلة' : 'Add block'}
          </Button>
          <div className="flex-1 h-px bg-border group-hover:bg-primary/30 transition-colors" />
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align="center">
        <p className="text-xs font-medium text-muted-foreground px-2 py-1 mb-1">
          {isRTL ? 'اختر نوع الكتلة' : 'Choose block type'}
        </p>
        <div className="grid grid-cols-2 gap-1">
          {blockTypes.map(([type, label]) => {
            const Icon = ICON_MAP[label.icon] || Type;
            return (
              <button
                key={type}
                onClick={() => addBlock(type as BlockType, index)}
                className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-muted text-sm text-start transition-colors"
              >
                <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{isRTL ? label.ar : label.en}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );

  return (
    <div className="space-y-0" dir={dir}>
      <AddBlockButton index={0} />
      {blocks.map((block, index) => {
        const label = BLOCK_LABELS[block.type];
        const Icon = ICON_MAP[label.icon] || Type;
        return (
          <div key={block.id}>
            <Card className="relative group">
              {/* Block toolbar */}
              <div className="flex items-center gap-1 px-3 py-2 border-b bg-muted/30">
                <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  {isRTL ? label.ar : label.en}
                </span>
                <div className="ms-auto flex items-center gap-0.5">
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0"
                    onClick={() => moveBlock(index, -1)}
                    disabled={index === 0}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0"
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === blocks.length - 1}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0"
                    onClick={() => duplicateBlock(index)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                    onClick={() => removeBlock(block.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {/* Block content editor */}
              <div className="p-4">
                <EditBlock
                  block={block}
                  onChange={(data) => updateBlock(block.id, data)}
                  isRTL={isRTL}
                  dir={dir}
                />
              </div>
            </Card>
            <AddBlockButton index={index + 1} />
          </div>
        );
      })}
      {blocks.length === 0 && (
        <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
          <p className="mb-2">{isRTL ? 'لا توجد كتل بعد' : 'No blocks yet'}</p>
          <p className="text-sm">{isRTL ? 'انقر على "إضافة كتلة" للبدء' : 'Click "Add block" above to get started'}</p>
        </div>
      )}
    </div>
  );
}
