import { useState, useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Upload, Copy, Trash2, Loader2, Image as ImageIcon, Search, Play, Film,
  FolderPlus, Folder, ChevronRight, Home, MoreVertical, FolderInput, ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface MediaFile {
  name: string;
  id: string;
  created_at: string;
  metadata: Record<string, any> | null;
  mediaType: 'image' | 'video';
  isFolder: boolean;
}

interface BucketConfig {
  bucket: string;
  rootFolder: string;
  label: string;
  accept: string;
  maxMB: number;
}

const BUCKETS: Record<string, BucketConfig> = {
  images: { bucket: 'public_media', rootFolder: 'posts', label: 'Images', accept: 'image/*', maxMB: 5 },
  videos: { bucket: 'videos', rootFolder: 'posts', label: 'Videos', accept: 'video/*', maxMB: 500 },
};

const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v', 'ogv', 'ogg'];
const ITEMS_PER_PAGE = 20;
const PLACEHOLDER = '.emptyFolderPlaceholder';

function isVideoFile(name: string) {
  return VIDEO_EXTENSIONS.includes(name.split('.').pop()?.toLowerCase() || '');
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function MediaLibrary() {
  const { isRTL } = useLanguage();
  const queryClient = useQueryClient();

  // Which bucket tab is active
  const [activeBucket, setActiveBucket] = useState<'images' | 'videos'>('images');
  const cfg = BUCKETS[activeBucket];

  // Folder path segments relative to the root folder
  const [pathSegments, setPathSegments] = useState<string[]>([]);
  const currentPath = [cfg.rootFolder, ...pathSegments].filter(Boolean).join('/');

  // UI state
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Dialogs
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<MediaFile | null>(null);
  const [moveDestination, setMoveDestination] = useState('');

  /* ---- data fetching ---- */
  const queryKey = ['media-library', activeBucket, currentPath];

  const { data: items, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(cfg.bucket)
        .list(currentPath, { limit: 500, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      return (data || [])
        .filter((f) => f.name !== PLACEHOLDER)
        .map((f) => ({
          ...f,
          mediaType: isVideoFile(f.name) ? 'video' as const : 'image' as const,
          isFolder: f.metadata === null || (f.id === null as any),
        }));
    },
  });

  /* ---- helpers ---- */
  const invalidate = () => queryClient.invalidateQueries({ queryKey });
  const joinPath = (...parts: string[]) => parts.filter(Boolean).join('/');

  const getPublicUrl = (name: string) =>
    `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${cfg.bucket}/${joinPath(currentPath, name)}`;

  const verifyUploadedFile = async (filePath: string) => {
    const parentPath = filePath.split('/').slice(0, -1).join('/');
    const fileName = filePath.split('/').pop();
    const { data, error } = await supabase.storage.from(cfg.bucket).list(parentPath, { search: fileName });
    if (error) throw error;
    if (!data?.some((item) => item.name === fileName)) {
      throw new Error(isRTL ? 'لم يتم العثور على الملف بعد الرفع' : 'Uploaded file could not be found');
    }
  };

  const copyUrl = (name: string) => {
    navigator.clipboard.writeText(getPublicUrl(name));
    toast.success(isRTL ? 'تم نسخ الرابط' : 'URL copied to clipboard');
  };

  const deleteFile = async (file: MediaFile) => {
    if (file.isFolder) {
      const { error } = await supabase.storage
        .from(cfg.bucket)
        .remove([joinPath(currentPath, file.name, PLACEHOLDER)]);
      if (error) toast.error(error.message);
      else { invalidate(); toast.success(isRTL ? 'تم حذف المجلد' : 'Folder deleted'); }
    } else {
      const { error } = await supabase.storage
        .from(cfg.bucket)
        .remove([joinPath(currentPath, file.name)]);
      if (error) toast.error(error.message);
      else { invalidate(); toast.success(isRTL ? 'تم الحذف' : 'Deleted'); }
    }
  };

  /* ---- upload ---- */
  const handleUpload = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    let successCount = 0;
    let failCount = 0;
    try {
      for (const file of Array.from(fileList)) {
        if (file.size > cfg.maxMB * 1024 * 1024) {
          toast.error(`${file.name} exceeds ${cfg.maxMB} MB limit`);
          failCount++;
          continue;
        }
        const ext = file.name.split('.').pop();
        const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
        const uploadPath = joinPath(currentPath, uniqueName);
        const { error } = await supabase.storage
          .from(cfg.bucket)
          .upload(uploadPath, file, {
            contentType: file.type || undefined,
            upsert: false,
          });
        if (error) {
          toast.error(`${file.name}: ${error.message}`);
          failCount++;
        } else {
          await verifyUploadedFile(uploadPath);
          successCount++;
        }
      }
      invalidate();
      if (successCount > 0) {
        toast.success(
          isRTL
            ? `تم رفع ${successCount} ملف بنجاح`
            : `Uploaded ${successCount} file${successCount > 1 ? 's' : ''} successfully`
        );
      } else if (failCount > 0) {
        toast.error(isRTL ? 'فشل رفع الملفات' : 'Upload failed');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  }, [cfg, currentPath, isRTL]);

  /* ---- create folder ---- */
  const createFolder = async () => {
    const name = newFolderName.trim().replace(/[^a-zA-Z0-9_\-\u0600-\u06FF ]/g, '');
    if (!name) return;
    const { error } = await supabase.storage
      .from(cfg.bucket)
      .upload(joinPath(currentPath, name, PLACEHOLDER), new Blob(['']));
    if (error) toast.error(error.message);
    else {
      invalidate();
      toast.success(isRTL ? 'تم إنشاء المجلد' : 'Folder created');
    }
    setNewFolderName('');
    setNewFolderOpen(false);
  };

  /* ---- move file ---- */
  const moveFile = async () => {
    if (!moveTarget || !moveDestination.trim()) return;
    const from = joinPath(currentPath, moveTarget.name);
    const to = joinPath(moveDestination.trim(), moveTarget.name);
    const { error } = await supabase.storage.from(cfg.bucket).move(from, to);
    if (error) toast.error(error.message);
    else {
      invalidate();
      toast.success(isRTL ? 'تم نقل الملف' : 'File moved');
    }
    setMoveTarget(null);
    setMoveDestination('');
    setMoveDialogOpen(false);
  };

  /* ---- navigate ---- */
  const enterFolder = (folderName: string) => {
    setPathSegments((prev) => [...prev, folderName]);
    setPage(1);
    setSearch('');
  };

  const navigateTo = (index: number) => {
    // index -1 = root
    setPathSegments((prev) => prev.slice(0, index + 1));
    setPage(1);
    setSearch('');
  };

  /* ---- filter & paginate ---- */
  const folders = (items || []).filter((f) => f.isFolder);
  const files = (items || []).filter((f) => !f.isFolder);
  const filteredFiles = files.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filteredFiles.length / ITEMS_PER_PAGE));
  const paginatedFiles = filteredFiles.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold font-heading">
          {isRTL ? 'مكتبة الوسائط' : 'Media Library'}
        </h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setNewFolderOpen(true)}>
            <FolderPlus className="h-4 w-4 me-1" />
            {isRTL ? 'مجلد جديد' : 'New Folder'}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = cfg.accept;
              input.multiple = true;
              input.onchange = (e) => handleUpload((e.target as HTMLInputElement).files);
              input.click();
            }}
            disabled={uploading}
          >
            {uploading ? <Loader2 className="h-4 w-4 me-1 animate-spin" /> : <Upload className="h-4 w-4 me-1" />}
            {isRTL ? 'رفع وسائط' : 'Upload'}
          </Button>
        </div>
      </div>

      {/* Bucket tabs + search */}
      <div className="flex flex-col sm:flex-row gap-4">
        <Tabs
          value={activeBucket}
          onValueChange={(v) => {
            setActiveBucket(v as any);
            setPathSegments([]);
            setPage(1);
            setSearch('');
          }}
          className="w-auto"
        >
          <TabsList>
            <TabsTrigger value="images" className="gap-1">
              <ImageIcon className="h-3.5 w-3.5" />
              {isRTL ? 'صور' : 'Images'}
            </TabsTrigger>
            <TabsTrigger value="videos" className="gap-1">
              <Film className="h-3.5 w-3.5" />
              {isRTL ? 'فيديو' : 'Videos'}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative max-w-md flex-1">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={isRTL ? 'بحث في الوسائط...' : 'Search files...'}
            className="ps-9"
          />
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-sm flex-wrap">
        <button
          onClick={() => navigateTo(-1)}
          className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
        >
          <Home className="h-4 w-4" />
          <span>{cfg.label}</span>
        </button>
        {pathSegments.map((seg, i) => (
          <span key={i} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            <button
              onClick={() => navigateTo(i)}
              className={cn(
                'hover:text-foreground transition-colors',
                i === pathSegments.length - 1 ? 'text-foreground font-medium' : 'text-muted-foreground'
              )}
            >
              {seg}
            </button>
          </span>
        ))}
        {pathSegments.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 ms-2"
            onClick={() => navigateTo(pathSegments.length - 2)}
          >
            <ArrowLeft className="h-3.5 w-3.5 me-1" />
            {isRTL ? 'رجوع' : 'Back'}
          </Button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : (
        <>
          {/* Folders */}
          {folders.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {folders.map((folder) => (
                <Card
                  key={folder.name}
                  className="overflow-hidden cursor-pointer hover:border-primary/50 transition-colors group"
                  onDoubleClick={() => enterFolder(folder.name)}
                  onClick={() => enterFolder(folder.name)}
                >
                  <CardContent className="p-4 flex flex-col items-center gap-2 relative">
                    <Folder className="h-10 w-10 text-primary/70" />
                    <p className="text-xs font-medium truncate w-full text-center">{folder.name}</p>
                    <div className="absolute top-1 end-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={(e) => { e.stopPropagation(); deleteFile(folder); }}
                        title={isRTL ? 'حذف المجلد' : 'Delete folder'}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Files */}
          {paginatedFiles.length === 0 && folders.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <ImageIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{isRTL ? 'لا توجد ملفات' : 'No media files found'}</p>
              </CardContent>
            </Card>
          ) : paginatedFiles.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {paginatedFiles.map((file) => {
                const isVideo = file.mediaType === 'video';
                return (
                  <Card key={file.id || file.name} className="overflow-hidden group">
                    <div className="aspect-square bg-muted relative">
                      {isVideo ? (
                        <>
                          <video
                            src={getPublicUrl(file.name)}
                            className="w-full h-full object-cover"
                            preload="metadata"
                            muted
                          />
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="bg-black/60 rounded-full p-2">
                              <Play className="h-6 w-6 text-white fill-white" />
                            </div>
                          </div>
                        </>
                      ) : (
                        <img
                          src={getPublicUrl(file.name)}
                          alt={file.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      )}
                      {/* Overlay actions */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => copyUrl(file.name)} title="Copy URL">
                          <Copy className="h-4 w-4" />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="secondary" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="center">
                            <DropdownMenuItem onClick={() => {
                              setMoveTarget(file);
                              setMoveDestination(currentPath);
                              setMoveDialogOpen(true);
                            }}>
                              <FolderInput className="h-4 w-4 me-2" />
                              {isRTL ? 'نقل' : 'Move'}
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => deleteFile(file)}>
                              <Trash2 className="h-4 w-4 me-2" />
                              {isRTL ? 'حذف' : 'Delete'}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    <div className="p-2">
                      <p className="text-xs truncate text-muted-foreground">{file.name}</p>
                      <div className="flex items-center gap-1">
                        {isVideo && <Film className="h-3 w-3 text-muted-foreground/70" />}
                        {file.metadata?.size && (
                          <p className="text-xs text-muted-foreground/70">{formatSize(file.metadata.size)}</p>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">
                {isRTL
                  ? `${(page - 1) * ITEMS_PER_PAGE + 1}-${Math.min(page * ITEMS_PER_PAGE, filteredFiles.length)} من ${filteredFiles.length}`
                  : `${(page - 1) * ITEMS_PER_PAGE + 1}-${Math.min(page * ITEMS_PER_PAGE, filteredFiles.length)} of ${filteredFiles.length}`}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  {isRTL ? 'السابق' : 'Previous'}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {page} / {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  {isRTL ? 'التالي' : 'Next'}
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* New Folder Dialog */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isRTL ? 'مجلد جديد' : 'New Folder'}</DialogTitle>
          </DialogHeader>
          <Input
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder={isRTL ? 'اسم المجلد' : 'Folder name'}
            onKeyDown={(e) => e.key === 'Enter' && createFolder()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewFolderOpen(false)}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button onClick={createFolder} disabled={!newFolderName.trim()}>
              {isRTL ? 'إنشاء' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move File Dialog */}
      <Dialog open={moveDialogOpen} onOpenChange={setMoveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isRTL ? 'نقل الملف' : 'Move File'}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {isRTL ? 'الملف:' : 'File:'} <span className="font-medium text-foreground">{moveTarget?.name}</span>
          </p>
          <Input
            value={moveDestination}
            onChange={(e) => setMoveDestination(e.target.value)}
            placeholder={isRTL ? 'المسار الجديد (مثال: posts/news)' : 'Destination path (e.g. posts/news)'}
          />
          <p className="text-xs text-muted-foreground">
            {isRTL
              ? 'أدخل المسار الكامل للمجلد الهدف داخل نفس المخزن'
              : 'Enter the full folder path within the same bucket'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveDialogOpen(false)}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button onClick={moveFile} disabled={!moveDestination.trim()}>
              {isRTL ? 'نقل' : 'Move'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
