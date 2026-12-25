import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Search, Folder, ChevronRight, Home, ArrowLeft, Play, Image as ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MediaPickerProps {
  type: 'image' | 'video';
  onSelect: (url: string, name: string) => void;
}

const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v', 'ogv', 'ogg'];
const PLACEHOLDER = '.emptyFolderPlaceholder';

function isVideoFile(name: string) {
  return VIDEO_EXTENSIONS.includes(name.split('.').pop()?.toLowerCase() || '');
}

export function MediaPicker({ type, onSelect }: MediaPickerProps) {
  const bucket = type === 'video' ? 'videos' : 'public_media';
  const rootFolder = 'posts';
  const [pathSegments, setPathSegments] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const currentPath = [rootFolder, ...pathSegments].filter(Boolean).join('/');

  const { data: items, isLoading } = useQuery({
    queryKey: ['media-picker', bucket, currentPath],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(bucket)
        .list(currentPath, { limit: 500, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      return (data || [])
        .filter((f) => f.name !== PLACEHOLDER)
        .map((f) => ({
          ...f,
          isFolder: f.metadata === null || (f.id === null as any),
          isVideo: isVideoFile(f.name),
        }));
    },
  });

  const getUrl = (name: string) =>
    `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${bucket}/${[currentPath, name].filter(Boolean).join('/')}`;

  const folders = (items || []).filter((f) => f.isFolder);
  const files = (items || []).filter((f) => {
    if (f.isFolder) return false;
    if (type === 'video' && !f.isVideo) return false;
    if (type === 'image' && f.isVideo) return false;
    return f.name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1 text-xs flex-wrap">
        <button
          type="button"
          onClick={() => setPathSegments([])}
          className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <Home className="h-3.5 w-3.5" />
          <span>{type === 'video' ? 'Videos' : 'Images'}</span>
        </button>
        {pathSegments.map((seg, i) => (
          <span key={i} className="flex items-center gap-1">
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <button
              type="button"
              onClick={() => setPathSegments((p) => p.slice(0, i + 1))}
              className="hover:text-foreground"
            >
              {seg}
            </button>
          </span>
        ))}
        {pathSegments.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 ms-1"
            onClick={() => setPathSegments((p) => p.slice(0, -1))}
          >
            <ArrowLeft className="h-3 w-3" />
          </Button>
        )}
      </div>

      <div className="relative">
        <Search className="absolute start-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search..."
          className="ps-8 h-9"
        />
      </div>

      <div className="max-h-[360px] overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : folders.length === 0 && files.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-12">
            <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
            No files in this folder
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {folders.map((folder) => (
              <button
                type="button"
                key={folder.name}
                onClick={() => setPathSegments((p) => [...p, folder.name])}
                className="aspect-square rounded-md border bg-muted/30 hover:border-primary/50 flex flex-col items-center justify-center gap-1 p-2"
              >
                <Folder className="h-8 w-8 text-primary/70" />
                <span className="text-[10px] truncate w-full text-center">{folder.name}</span>
              </button>
            ))}
            {files.map((file) => {
              const url = getUrl(file.name);
              return (
                <button
                  type="button"
                  key={file.id || file.name}
                  onClick={() => onSelect(url, file.name)}
                  className={cn(
                    'aspect-square rounded-md border overflow-hidden bg-muted relative group hover:border-primary transition-colors'
                  )}
                  title={file.name}
                >
                  {file.isVideo ? (
                    <>
                      <video src={url} className="w-full h-full object-cover" preload="metadata" muted />
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="bg-black/60 rounded-full p-1.5">
                          <Play className="h-4 w-4 text-white fill-white" />
                        </div>
                      </div>
                    </>
                  ) : (
                    <img src={url} alt={file.name} className="w-full h-full object-cover" loading="lazy" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
