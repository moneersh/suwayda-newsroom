import { Block } from './types';
import { cn } from '@/lib/utils';
import DOMPurify from 'dompurify';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ContactFormEmbed } from './ContactFormEmbed';

interface BlockRendererProps {
  blocks: Block[];
  isRTL: boolean;
}

export function BlockRenderer({ blocks, isRTL }: BlockRendererProps) {
  // Collect headings for TOC
  const headings = blocks
    .filter(b => b.type === 'heading' && b.data.text)
    .map(b => ({ id: b.id, text: b.data.text, level: b.data.level }));

  return (
    <div className="space-y-6">
      {blocks.map(block => (
        <RenderBlock key={block.id} block={block} isRTL={isRTL} headings={headings} />
      ))}
    </div>
  );
}

function RenderBlock({ block, isRTL, headings }: { block: Block; isRTL: boolean; headings: any[] }) {
  const { type, data, id } = block;

  switch (type) {
    case 'heading': {
      const Tag = `h${data.level || 2}` as keyof JSX.IntrinsicElements;
      const sizes: Record<number, string> = {
        1: 'text-4xl font-bold',
        2: 'text-3xl font-bold',
        3: 'text-2xl font-semibold',
        4: 'text-xl font-semibold',
      };
      return (
        <Tag id={id} className={cn(sizes[data.level || 2], 'font-heading scroll-mt-20')}>
          {data.text}
        </Tag>
      );
    }

    case 'text':
      return (
        <div
          className="prose prose-sm md:prose-base max-w-none dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(data.html || '') }}
        />
      );

    case 'image': {
      const widthClasses = {
        full: 'w-full',
        wide: 'max-w-4xl mx-auto',
        medium: 'max-w-2xl mx-auto',
      };
      return (
        <figure className={cn(widthClasses[data.width as keyof typeof widthClasses] || 'w-full')}>
          {data.src && (
            <img
              src={data.src}
              alt={data.alt || ''}
              className="rounded-lg w-full object-cover"
              loading="lazy"
            />
          )}
          {data.caption && (
            <figcaption className="text-sm text-muted-foreground mt-2 text-center">
              {data.caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'video': {
      const embedUrl = getVideoEmbedUrl(data.url);
      return (
        <figure>
          {embedUrl ? (
            <div className="relative w-full aspect-video rounded-lg overflow-hidden">
              <iframe
                src={embedUrl}
                className="absolute inset-0 w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              />
            </div>
          ) : data.url ? (
            <video src={data.url} controls className="w-full rounded-lg" />
          ) : null}
          {data.caption && (
            <figcaption className="text-sm text-muted-foreground mt-2 text-center">
              {data.caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'quote':
      return (
        <blockquote className="border-s-4 border-primary ps-4 py-2 italic">
          <p className="text-lg">{data.text}</p>
          {data.author && (
            <footer className="text-sm text-muted-foreground mt-2">— {data.author}</footer>
          )}
        </blockquote>
      );

    case 'table': {
      const headers: string[] = data.headers || [];
      const rows: string[][] = data.rows || [];
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-border rounded-lg">
            <thead>
              <tr className="bg-muted">
                {headers.map((h: string, i: number) => (
                  <th key={i} className="border border-border px-4 py-2 text-start font-semibold text-sm">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row: string[], ri: number) => (
                <tr key={ri} className="even:bg-muted/30">
                  {row.map((cell: string, ci: number) => (
                    <td key={ci} className="border border-border px-4 py-2 text-sm">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case 'columns': {
      const template = getColumnTemplate(data.layout);
      return (
        <div className="grid gap-6" style={{ gridTemplateColumns: template }}>
          {(data.columns || []).map((col: any, i: number) => (
            <div key={i} className="prose prose-sm max-w-none dark:prose-invert">
              {col.content && <p>{col.content}</p>}
            </div>
          ))}
        </div>
      );
    }

    case 'spacer': {
      const heights = { sm: 'h-4', md: 'h-8', lg: 'h-12', xl: 'h-16' };
      return <div className={heights[data.height as keyof typeof heights] || 'h-8'} />;
    }

    case 'divider':
      return <hr className="border-border" />;

    case 'hero':
      return (
        <div
          className={cn(
            'relative rounded-xl overflow-hidden py-16 px-8',
            data.backgroundImage ? 'text-white' : 'bg-primary/5'
          )}
          style={data.backgroundImage ? { backgroundImage: `url(${data.backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
        >
          {data.backgroundImage && <div className="absolute inset-0 bg-black/50" />}
          <div className={cn('relative z-10', {
            'text-start': data.alignment === 'left',
            'text-center': data.alignment === 'center',
            'text-end': data.alignment === 'right',
          })}>
            {data.title && <h2 className="text-3xl md:text-4xl font-bold mb-3">{data.title}</h2>}
            {data.subtitle && <p className="text-lg opacity-90">{data.subtitle}</p>}
          </div>
        </div>
      );

    case 'accordion': {
      const items = data.items || [];
      return (
        <Accordion type="multiple" className="w-full">
          {items.map((item: any, i: number) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger>{item.title}</AccordionTrigger>
              <AccordionContent>{item.content}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      );
    }

    case 'toc':
      return (
        <nav className="bg-muted/30 border rounded-lg p-4">
          <h3 className="font-semibold mb-3">{isRTL ? 'فهرس المحتويات' : 'Table of Contents'}</h3>
          <ul className="space-y-1.5">
            {headings.map((h) => (
              <li key={h.id} style={{ paddingInlineStart: `${(h.level - 1) * 16}px` }}>
                <a
                  href={`#${h.id}`}
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      );

    case 'cta':
      return (
        <div className="bg-primary/5 border rounded-xl p-8 text-center">
          {data.text && <p className="text-lg mb-4">{data.text}</p>}
          {data.buttonText && (
            <a
              href={data.buttonUrl || '#'}
              className={cn(
                'inline-flex items-center justify-center rounded-md px-6 py-2.5 font-medium transition-colors',
                data.variant === 'primary' && 'bg-primary text-primary-foreground hover:bg-primary/90',
                data.variant === 'secondary' && 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
                data.variant === 'outline' && 'border border-primary text-primary hover:bg-primary/10'
              )}
            >
              {data.buttonText}
            </a>
          )}
        </div>
      );

    case 'contact_form':
      return <ContactFormEmbed isRTL={isRTL} />;

    default:
      return null;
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

function getVideoEmbedUrl(url: string): string | null {
  if (!url) return null;
  // YouTube
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return null;
}
