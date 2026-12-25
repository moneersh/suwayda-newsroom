import { Block } from './types';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RichTextEditor } from '@/components/editor/RichTextEditor';
import { Plus, Trash2 } from 'lucide-react';

interface EditBlockProps {
  block: Block;
  onChange: (data: Record<string, any>) => void;
  isRTL: boolean;
  dir: 'ltr' | 'rtl';
}

export function EditBlock({ block, onChange, isRTL, dir }: EditBlockProps) {
  const { type, data } = block;

  switch (type) {
    case 'heading':
      return (
        <div className="space-y-2">
          <Select
            value={String(data.level || 2)}
            onValueChange={(v) => onChange({ ...data, level: Number(v) })}
          >
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">H1</SelectItem>
              <SelectItem value="2">H2</SelectItem>
              <SelectItem value="3">H3</SelectItem>
              <SelectItem value="4">H4</SelectItem>
            </SelectContent>
          </Select>
          <Input
            value={data.text || ''}
            onChange={(e) => onChange({ ...data, text: e.target.value })}
            placeholder={isRTL ? 'نص العنوان...' : 'Heading text...'}
            dir={dir}
            className="text-lg font-semibold"
          />
        </div>
      );

    case 'text':
      return (
        <RichTextEditor
          content={data.html || ''}
          onChange={(html) => onChange({ ...data, html })}
          dir={dir}
        />
      );

    case 'image':
      return (
        <div className="space-y-3">
          <Input
            value={data.src || ''}
            onChange={(e) => onChange({ ...data, src: e.target.value })}
            placeholder={isRTL ? 'رابط الصورة...' : 'Image URL...'}
            dir="ltr"
          />
          {data.src && (
            <img src={data.src} alt={data.alt} className="max-h-48 rounded-md object-cover" />
          )}
          <div className="grid grid-cols-2 gap-2">
            <Input
              value={data.alt || ''}
              onChange={(e) => onChange({ ...data, alt: e.target.value })}
              placeholder={isRTL ? 'نص بديل' : 'Alt text'}
              dir={dir}
            />
            <Input
              value={data.caption || ''}
              onChange={(e) => onChange({ ...data, caption: e.target.value })}
              placeholder={isRTL ? 'تعليق' : 'Caption'}
              dir={dir}
            />
          </div>
          <Select
            value={data.width || 'full'}
            onValueChange={(v) => onChange({ ...data, width: v })}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full">{isRTL ? 'عرض كامل' : 'Full width'}</SelectItem>
              <SelectItem value="wide">{isRTL ? 'عريض' : 'Wide'}</SelectItem>
              <SelectItem value="medium">{isRTL ? 'متوسط' : 'Medium'}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );

    case 'video':
      return (
        <div className="space-y-3">
          <Input
            value={data.url || ''}
            onChange={(e) => onChange({ ...data, url: e.target.value })}
            placeholder={isRTL ? 'رابط الفيديو (YouTube, Vimeo...)' : 'Video URL (YouTube, Vimeo...)'}
            dir="ltr"
          />
          <Input
            value={data.caption || ''}
            onChange={(e) => onChange({ ...data, caption: e.target.value })}
            placeholder={isRTL ? 'تعليق' : 'Caption'}
            dir={dir}
          />
        </div>
      );

    case 'quote':
      return (
        <div className="space-y-3">
          <Textarea
            value={data.text || ''}
            onChange={(e) => onChange({ ...data, text: e.target.value })}
            placeholder={isRTL ? 'نص الاقتباس...' : 'Quote text...'}
            dir={dir}
            rows={3}
          />
          <Input
            value={data.author || ''}
            onChange={(e) => onChange({ ...data, author: e.target.value })}
            placeholder={isRTL ? 'المؤلف' : 'Author'}
            dir={dir}
          />
        </div>
      );

    case 'table':
      return <TableEditor data={data} onChange={onChange} isRTL={isRTL} dir={dir} />;

    case 'columns':
      return (
        <div className="space-y-3">
          <Select
            value={data.layout || '1-1'}
            onValueChange={(v) => {
              const colCount = v === '1-1-1' ? 3 : 2;
              const columns = Array.from({ length: colCount }, (_, i) => data.columns?.[i] || { blocks: [] });
              onChange({ ...data, layout: v, columns });
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1-1">{isRTL ? 'عمودين متساويين' : '2 Equal Columns'}</SelectItem>
              <SelectItem value="1-2">{isRTL ? '1/3 + 2/3' : '1/3 + 2/3'}</SelectItem>
              <SelectItem value="2-1">{isRTL ? '2/3 + 1/3' : '2/3 + 1/3'}</SelectItem>
              <SelectItem value="1-1-1">{isRTL ? '3 أعمدة' : '3 Columns'}</SelectItem>
            </SelectContent>
          </Select>
          <div className="grid gap-3" style={{ gridTemplateColumns: getColumnTemplate(data.layout) }}>
            {(data.columns || []).map((col: any, i: number) => (
              <div key={i} className="border rounded-lg p-3 bg-muted/20 min-h-[80px]">
                <p className="text-xs text-muted-foreground mb-2">
                  {isRTL ? `العمود ${i + 1}` : `Column ${i + 1}`}
                </p>
                <Textarea
                  value={col.content || ''}
                  onChange={(e) => {
                    const cols = [...(data.columns || [])];
                    cols[i] = { ...cols[i], content: e.target.value };
                    onChange({ ...data, columns: cols });
                  }}
                  placeholder={isRTL ? 'محتوى العمود...' : 'Column content...'}
                  dir={dir}
                  rows={3}
                />
              </div>
            ))}
          </div>
        </div>
      );

    case 'spacer':
      return (
        <Select
          value={data.height || 'md'}
          onValueChange={(v) => onChange({ ...data, height: v })}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="sm">{isRTL ? 'صغير (16px)' : 'Small (16px)'}</SelectItem>
            <SelectItem value="md">{isRTL ? 'متوسط (32px)' : 'Medium (32px)'}</SelectItem>
            <SelectItem value="lg">{isRTL ? 'كبير (48px)' : 'Large (48px)'}</SelectItem>
            <SelectItem value="xl">{isRTL ? 'كبير جداً (64px)' : 'Extra Large (64px)'}</SelectItem>
          </SelectContent>
        </Select>
      );

    case 'divider':
      return (
        <div className="flex items-center justify-center py-2">
          <hr className="w-full border-border" />
        </div>
      );

    case 'hero':
      return (
        <div className="space-y-3">
          <Input
            value={data.title || ''}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            placeholder={isRTL ? 'عنوان البانر...' : 'Hero title...'}
            dir={dir}
            className="text-lg font-bold"
          />
          <Textarea
            value={data.subtitle || ''}
            onChange={(e) => onChange({ ...data, subtitle: e.target.value })}
            placeholder={isRTL ? 'نص فرعي...' : 'Subtitle text...'}
            dir={dir}
            rows={2}
          />
          <Input
            value={data.backgroundImage || ''}
            onChange={(e) => onChange({ ...data, backgroundImage: e.target.value })}
            placeholder={isRTL ? 'رابط صورة الخلفية' : 'Background image URL'}
            dir="ltr"
          />
          <Select
            value={data.alignment || 'center'}
            onValueChange={(v) => onChange({ ...data, alignment: v })}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">{isRTL ? 'يسار' : 'Left'}</SelectItem>
              <SelectItem value="center">{isRTL ? 'وسط' : 'Center'}</SelectItem>
              <SelectItem value="right">{isRTL ? 'يمين' : 'Right'}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );

    case 'accordion':
      return <AccordionEditor data={data} onChange={onChange} isRTL={isRTL} dir={dir} />;

    case 'toc':
      return (
        <div className="text-sm text-muted-foreground p-3 bg-muted/30 rounded-md">
          {isRTL
            ? 'سيتم إنشاء فهرس المحتويات تلقائياً من العناوين الموجودة في الصفحة'
            : 'Table of contents will be auto-generated from headings on the page'}
        </div>
      );

    case 'cta':
      return (
        <div className="space-y-3">
          <Textarea
            value={data.text || ''}
            onChange={(e) => onChange({ ...data, text: e.target.value })}
            placeholder={isRTL ? 'نص الدعوة للإجراء...' : 'CTA text...'}
            dir={dir}
            rows={2}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              value={data.buttonText || ''}
              onChange={(e) => onChange({ ...data, buttonText: e.target.value })}
              placeholder={isRTL ? 'نص الزر' : 'Button text'}
              dir={dir}
            />
            <Input
              value={data.buttonUrl || ''}
              onChange={(e) => onChange({ ...data, buttonUrl: e.target.value })}
              placeholder={isRTL ? 'رابط الزر' : 'Button URL'}
              dir="ltr"
            />
          </div>
          <Select
            value={data.variant || 'primary'}
            onValueChange={(v) => onChange({ ...data, variant: v })}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="primary">{isRTL ? 'رئيسي' : 'Primary'}</SelectItem>
              <SelectItem value="secondary">{isRTL ? 'ثانوي' : 'Secondary'}</SelectItem>
              <SelectItem value="outline">{isRTL ? 'محيط' : 'Outline'}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );

    case 'contact_form':
      return (
        <div className="text-sm text-muted-foreground p-3 bg-muted/30 rounded-md">
          {isRTL
            ? 'سيتم عرض نموذج الاتصال المدمج هنا (الاسم، البريد الإلكتروني، الموضوع، الرسالة)'
            : 'The built-in contact form will be displayed here (Name, Email, Subject, Message)'}
        </div>
      );

    default:
      return <p className="text-muted-foreground text-sm">Unknown block type: {type}</p>;
  }
}

function getColumnTemplate(layout: string) {
  switch (layout) {
    case '1-2': return '1fr 2fr';
    case '2-1': return '2fr 1fr';
    case '1-1-1': return '1fr 1fr 1fr';
    default: return '1fr 1fr';
  }
}

function TableEditor({ data, onChange, isRTL, dir }: { data: any; onChange: any; isRTL: boolean; dir: string }) {
  const headers: string[] = data.headers || ['Column 1', 'Column 2'];
  const rows: string[][] = data.rows || [['', '']];

  const addColumn = () => {
    onChange({
      ...data,
      headers: [...headers, `Column ${headers.length + 1}`],
      rows: rows.map((r: string[]) => [...r, '']),
    });
  };

  const addRow = () => {
    onChange({ ...data, rows: [...rows, Array(headers.length).fill('')] });
  };

  const removeRow = (i: number) => {
    onChange({ ...data, rows: rows.filter((_: any, idx: number) => idx !== i) });
  };

  const removeColumn = (i: number) => {
    if (headers.length <= 1) return;
    onChange({
      ...data,
      headers: headers.filter((_: any, idx: number) => idx !== i),
      rows: rows.map((r: string[]) => r.filter((_: any, idx: number) => idx !== i)),
    });
  };

  return (
    <div className="space-y-2 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            {headers.map((h: string, i: number) => (
              <th key={i} className="p-1">
                <div className="flex gap-1">
                  <Input
                    value={h}
                    onChange={(e) => {
                      const nh = [...headers];
                      nh[i] = e.target.value;
                      onChange({ ...data, headers: nh });
                    }}
                    className="text-xs font-semibold"
                    dir={dir}
                  />
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 shrink-0" onClick={() => removeColumn(i)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </th>
            ))}
            <th className="p-1 w-8" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row: string[], ri: number) => (
            <tr key={ri}>
              {row.map((cell: string, ci: number) => (
                <td key={ci} className="p-1">
                  <Input
                    value={cell}
                    onChange={(e) => {
                      const nr = rows.map((r: string[], idx: number) =>
                        idx === ri ? r.map((c: string, j: number) => j === ci ? e.target.value : c) : r
                      );
                      onChange({ ...data, rows: nr });
                    }}
                    className="text-xs"
                    dir={dir}
                  />
                </td>
              ))}
              <td className="p-1">
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => removeRow(ri)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={addRow}>
          <Plus className="h-3 w-3 me-1" /> {isRTL ? 'صف' : 'Row'}
        </Button>
        <Button variant="outline" size="sm" onClick={addColumn}>
          <Plus className="h-3 w-3 me-1" /> {isRTL ? 'عمود' : 'Column'}
        </Button>
      </div>
    </div>
  );
}

function AccordionEditor({ data, onChange, isRTL, dir }: { data: any; onChange: any; isRTL: boolean; dir: string }) {
  const items: { title: string; content: string }[] = data.items || [];

  const addItem = () => {
    onChange({ ...data, items: [...items, { title: '', content: '' }] });
  };

  const removeItem = (i: number) => {
    onChange({ ...data, items: items.filter((_, idx) => idx !== i) });
  };

  const updateItem = (i: number, field: string, value: string) => {
    const updated = items.map((item, idx) => idx === i ? { ...item, [field]: value } : item);
    onChange({ ...data, items: updated });
  };

  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="border rounded-md p-3 space-y-2">
          <div className="flex gap-2">
            <Input
              value={item.title}
              onChange={(e) => updateItem(i, 'title', e.target.value)}
              placeholder={isRTL ? 'السؤال / العنوان' : 'Question / Title'}
              dir={dir}
              className="font-medium"
            />
            <Button variant="ghost" size="sm" className="h-9 w-9 p-0 shrink-0" onClick={() => removeItem(i)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Textarea
            value={item.content}
            onChange={(e) => updateItem(i, 'content', e.target.value)}
            placeholder={isRTL ? 'الإجابة / المحتوى' : 'Answer / Content'}
            dir={dir}
            rows={2}
          />
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={addItem}>
        <Plus className="h-3 w-3 me-1" /> {isRTL ? 'إضافة عنصر' : 'Add item'}
      </Button>
    </div>
  );
}
