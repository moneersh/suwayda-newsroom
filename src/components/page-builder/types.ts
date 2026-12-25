export type BlockType =
  | 'heading'
  | 'text'
  | 'image'
  | 'video'
  | 'quote'
  | 'table'
  | 'columns'
  | 'spacer'
  | 'divider'
  | 'hero'
  | 'accordion'
  | 'toc'
  | 'cta'
  | 'contact_form';

export interface Block {
  id: string;
  type: BlockType;
  data: Record<string, any>;
}

export interface HeadingData {
  text: string;
  level: 1 | 2 | 3 | 4;
}

export interface TextData {
  html: string;
}

export interface ImageData {
  src: string;
  alt: string;
  caption: string;
  width: 'full' | 'wide' | 'medium';
}

export interface VideoData {
  url: string;
  caption: string;
}

export interface QuoteData {
  text: string;
  author: string;
}

export interface TableData {
  headers: string[];
  rows: string[][];
}

export interface ColumnsData {
  columns: { blocks: Block[] }[];
  layout: '1-1' | '1-2' | '2-1' | '1-1-1';
}

export interface SpacerData {
  height: 'sm' | 'md' | 'lg' | 'xl';
}

export interface HeroData {
  title: string;
  subtitle: string;
  backgroundImage: string;
  alignment: 'left' | 'center' | 'right';
}

export interface AccordionData {
  items: { title: string; content: string }[];
}

export interface CTAData {
  text: string;
  buttonText: string;
  buttonUrl: string;
  variant: 'primary' | 'secondary' | 'outline';
}

export const BLOCK_LABELS: Record<BlockType, { en: string; ar: string; icon: string }> = {
  heading: { en: 'Heading', ar: 'عنوان', icon: 'Heading' },
  text: { en: 'Text', ar: 'نص', icon: 'Type' },
  image: { en: 'Image', ar: 'صورة', icon: 'Image' },
  video: { en: 'Video', ar: 'فيديو', icon: 'Video' },
  quote: { en: 'Quote', ar: 'اقتباس', icon: 'Quote' },
  table: { en: 'Table', ar: 'جدول', icon: 'Table' },
  columns: { en: 'Columns', ar: 'أعمدة', icon: 'Columns' },
  spacer: { en: 'Spacer', ar: 'مسافة', icon: 'Space' },
  divider: { en: 'Divider', ar: 'فاصل', icon: 'Minus' },
  hero: { en: 'Hero Banner', ar: 'بانر رئيسي', icon: 'Monitor' },
  accordion: { en: 'Accordion / FAQ', ar: 'أسئلة شائعة', icon: 'ListCollapse' },
  toc: { en: 'Table of Contents', ar: 'فهرس المحتويات', icon: 'List' },
  cta: { en: 'Call to Action', ar: 'دعوة للإجراء', icon: 'MousePointerClick' },
  contact_form: { en: 'Contact Form', ar: 'نموذج اتصال', icon: 'Mail' },
};

export function createDefaultBlock(type: BlockType): Block {
  const id = crypto.randomUUID();
  const defaults: Record<BlockType, Record<string, any>> = {
    heading: { text: '', level: 2 },
    text: { html: '' },
    image: { src: '', alt: '', caption: '', width: 'full' },
    video: { url: '', caption: '' },
    quote: { text: '', author: '' },
    table: { headers: ['Column 1', 'Column 2'], rows: [['', '']] },
    columns: { columns: [{ blocks: [] }, { blocks: [] }], layout: '1-1' },
    spacer: { height: 'md' },
    divider: {},
    hero: { title: '', subtitle: '', backgroundImage: '', alignment: 'center' },
    accordion: { items: [{ title: '', content: '' }] },
    toc: {},
    cta: { text: '', buttonText: '', buttonUrl: '', variant: 'primary' },
    contact_form: {},
  };
  return { id, type, data: defaults[type] };
}
