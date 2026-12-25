import { useCallback, useState, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import { VideoNode } from './extensions/VideoNode';
import { MediaPicker } from './MediaPicker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Bold, Italic, List, ListOrdered, Quote, Heading2, Heading3, Undo, Redo, Link2, Unlink, ImageIcon, VideoIcon, Loader2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface RichTextEditorProps {
  content: string;
  onChange: (content: string) => void;
  placeholder?: string;
  className?: string;
  dir?: 'ltr' | 'rtl';
}

const VIDEO_DIRECT_EXT = /\.(mp4|webm|ogg|mov)(\?.*)?$/i;

function normalizeUrl(raw: string): string {
  const url = raw.trim();
  if (!url) return '';
  if (/^(https?:|mailto:|tel:|\/)/i.test(url)) return url;
  return `https://${url}`;
}

export function RichTextEditor({ content, onChange, placeholder, className, dir = 'ltr' }: RichTextEditorProps) {
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkNewTab, setLinkNewTab] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState(0);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'editor-inline-image',
        },
      }),
      Youtube.configure({
        HTMLAttributes: {
          class: 'editor-inline-video',
        },
        width: 640,
        height: 360,
      }),
      VideoNode,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm max-w-none min-h-[300px] p-4 focus:outline-none',
          dir === 'rtl' && 'text-right'
        ),
        dir,
      },
    },
  });

  const handleImageUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `posts/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const { error } = await supabase.storage.from('public_media').upload(fileName, file);
      if (error) throw error;

      const url = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/public_media/${fileName}`;
      editor?.chain().focus().setImage({ src: url }).run();
      toast.success('Image inserted');
      setImageDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }, [editor]);

  const insertImageFromUrl = useCallback(() => {
    if (!imageUrl.trim()) return;
    editor?.chain().focus().setImage({ src: imageUrl.trim() }).run();
    setImageUrl('');
    setImageDialogOpen(false);
  }, [editor, imageUrl]);

  const handleVideoUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('video/')) {
      toast.error('Please select a video file');
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      toast.error('Video must be less than 500 MB');
      return;
    }
    setVideoUploading(true);
    setVideoUploadProgress(0);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `posts/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const interval = setInterval(() => {
        setVideoUploadProgress((p) => Math.min(p + 10, 90));
      }, 400);
      const { error } = await supabase.storage.from('videos').upload(fileName, file);
      clearInterval(interval);
      if (error) throw error;
      const { data: uploaded, error: verifyError } = await supabase.storage
        .from('videos')
        .list('posts', { search: fileName.split('/').pop() });
      if (verifyError) throw verifyError;
      if (!uploaded?.some((item) => item.name === fileName.split('/').pop())) {
        throw new Error('Uploaded video could not be found');
      }
      setVideoUploadProgress(100);
      const url = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/videos/${fileName}`;
      editor?.chain().focus().setVideo({ src: url }).run();
      toast.success('Video inserted');
      setVideoDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setVideoUploading(false);
      setVideoUploadProgress(0);
    }
  }, [editor]);

  const insertVideoFromUrl = useCallback(() => {
    const raw = videoUrl.trim();
    if (!raw) return;
    if (VIDEO_DIRECT_EXT.test(raw)) {
      editor?.chain().focus().setVideo({ src: raw }).run();
    } else {
      editor?.chain().focus().setYoutubeVideo({ src: raw }).run();
    }
    setVideoUrl('');
    setVideoDialogOpen(false);
  }, [editor, videoUrl]);

  const openLinkDialog = useCallback(() => {
    const existing = editor?.getAttributes('link')?.href || '';
    setLinkUrl(existing);
    setLinkNewTab(true);
    setLinkDialogOpen(true);
  }, [editor]);

  const applyLink = useCallback(() => {
    const normalized = normalizeUrl(linkUrl);
    if (!normalized) {
      setLinkDialogOpen(false);
      return;
    }
    editor?.chain().focus().extendMarkRange('link').setLink({
      href: normalized,
      target: linkNewTab ? '_blank' : null,
      rel: linkNewTab ? 'noopener noreferrer' : null,
    } as any).run();
    setLinkDialogOpen(false);
    setLinkUrl('');
  }, [editor, linkUrl, linkNewTab]);

  // Sync content when prop changes (e.g. async data load)
  useEffect(() => {
    if (editor && content && editor.isEmpty) {
      editor.commands.setContent(content);
    }
  }, [editor, content]);

  if (!editor) {
    return null;
  }

  const ToolbarButton = ({
    onClick,
    isActive,
    children,
    title
  }: {
    onClick: () => void;
    isActive?: boolean;
    children: React.ReactNode;
    title: string;
  }) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn(
        'h-8 w-8 p-0',
        isActive && 'bg-muted'
      )}
      title={title}
    >
      {children}
    </Button>
  );

  return (
    <>
      <div className={cn('border rounded-lg overflow-hidden', className)}>
        <div className="flex flex-wrap gap-1 p-2 border-b bg-muted/30">
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBold().run()}
            isActive={editor.isActive('bold')}
            title="Bold"
          >
            <Bold className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleItalic().run()}
            isActive={editor.isActive('italic')}
            title="Italic"
          >
            <Italic className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-6 bg-border mx-1" />
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            isActive={editor.isActive('heading', { level: 2 })}
            title="Heading 2"
          >
            <Heading2 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            isActive={editor.isActive('heading', { level: 3 })}
            title="Heading 3"
          >
            <Heading3 className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-6 bg-border mx-1" />
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            isActive={editor.isActive('bulletList')}
            title="Bullet List"
          >
            <List className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            isActive={editor.isActive('orderedList')}
            title="Ordered List"
          >
            <ListOrdered className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={openLinkDialog}
            isActive={editor.isActive('link')}
            title="Link"
          >
            <Link2 className="h-4 w-4" />
          </ToolbarButton>
          {editor.isActive('link') && (
            <ToolbarButton
              onClick={() => editor.chain().focus().unsetLink().run()}
              title="Unlink"
            >
              <Unlink className="h-4 w-4" />
            </ToolbarButton>
          )}
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            isActive={editor.isActive('blockquote')}
            title="Quote"
          >
            <Quote className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-6 bg-border mx-1" />
          <ToolbarButton
            onClick={() => setImageDialogOpen(true)}
            title="Insert Image"
          >
            <ImageIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => setVideoDialogOpen(true)}
            title="Insert Video"
          >
            <VideoIcon className="h-4 w-4" />
          </ToolbarButton>
          <div className="w-px h-6 bg-border mx-1" />
          <ToolbarButton
            onClick={() => editor.chain().focus().undo().run()}
            title="Undo"
          >
            <Undo className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().redo().run()}
            title="Redo"
          >
            <Redo className="h-4 w-4" />
          </ToolbarButton>
        </div>
        <EditorContent editor={editor} />
      </div>

      {/* Image Insert Dialog */}
      <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Image</DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="upload">
            <TabsList className="w-full">
              <TabsTrigger value="upload" className="flex-1">Upload</TabsTrigger>
              <TabsTrigger value="library" className="flex-1">Library</TabsTrigger>
              <TabsTrigger value="url" className="flex-1">URL</TabsTrigger>
            </TabsList>
            <TabsContent value="upload" className="space-y-4 pt-4">
              <div
                className={cn(
                  'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors hover:border-primary/50',
                  uploading && 'opacity-50 cursor-not-allowed'
                )}
                onClick={() => {
                  if (uploading) return;
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'image/*';
                  input.onchange = (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (file) handleImageUpload(file);
                  };
                  input.click();
                }}
              >
                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <ImageIcon className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-medium">Click to upload image</p>
                    <p className="text-xs text-muted-foreground">PNG, JPG, GIF up to 5MB</p>
                  </div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="library" className="pt-4">
              <MediaPicker
                type="image"
                onSelect={(url) => {
                  editor?.chain().focus().setImage({ src: url }).run();
                  toast.success('Image inserted');
                  setImageDialogOpen(false);
                }}
              />
            </TabsContent>
            <TabsContent value="url" className="space-y-4 pt-4">
              <div>
                <Label>Image URL</Label>
                <Input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://example.com/image.jpg"
                />
              </div>
              <DialogFooter>
                <Button onClick={insertImageFromUrl} disabled={!imageUrl.trim()}>
                  Insert
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Video Insert Dialog */}
      <Dialog open={videoDialogOpen} onOpenChange={setVideoDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Video</DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="upload">
            <TabsList className="w-full">
              <TabsTrigger value="upload" className="flex-1 gap-1">
                <Upload className="h-3.5 w-3.5" />
                Upload
              </TabsTrigger>
              <TabsTrigger value="library" className="flex-1">Library</TabsTrigger>
              <TabsTrigger value="url" className="flex-1">URL</TabsTrigger>
            </TabsList>
            <TabsContent value="upload" className="space-y-4 pt-4">
              <div
                className={cn(
                  'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors hover:border-primary/50',
                  videoUploading && 'opacity-50 cursor-not-allowed'
                )}
                onClick={() => {
                  if (videoUploading) return;
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'video/*';
                  input.onchange = (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (file) handleVideoUpload(file);
                  };
                  input.click();
                }}
              >
                {videoUploading ? (
                  <div className="space-y-3">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                    <Progress value={videoUploadProgress} className="h-2" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-medium">Click to upload video</p>
                    <p className="text-xs text-muted-foreground">Video files up to 500 MB</p>
                  </div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="library" className="pt-4">
              <MediaPicker
                type="video"
                onSelect={(url) => {
                  editor?.chain().focus().setVideo({ src: url }).run();
                  toast.success('Video inserted');
                  setVideoDialogOpen(false);
                }}
              />
            </TabsContent>
            <TabsContent value="url" className="space-y-4 pt-4">
              <div>
                <Label>YouTube, Vimeo or direct video URL</Label>
                <Input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
                <p className="text-xs text-muted-foreground mt-2">
                  YouTube/Vimeo will be embedded. .mp4/.webm links play directly.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={insertVideoFromUrl} disabled={!videoUrl.trim()}>
                  Insert Video
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Link Insert Dialog */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Link</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <Label htmlFor="link-url">URL</Label>
              <Input
                id="link-url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="example.com or https://example.com"
                autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') applyLink(); }}
              />
              <p className="text-xs text-muted-foreground mt-1">
                If you omit https://, it will be added automatically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="link-new-tab"
                checked={linkNewTab}
                onCheckedChange={(v) => setLinkNewTab(!!v)}
              />
              <Label htmlFor="link-new-tab" className="text-sm cursor-pointer">
                Open in new tab
              </Label>
            </div>
            <DialogFooter>
              <Button onClick={applyLink} disabled={!linkUrl.trim()}>
                Apply
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
