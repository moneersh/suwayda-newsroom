import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, X, Loader2, GripVertical, Image as ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface GalleryImage {
  id?: string;
  image_path: string;
  caption_en?: string;
  caption_ar?: string;
  credit?: string;
  sort_order: number;
}

interface GalleryUploadProps {
  images: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
  bucket?: string;
  folder?: string;
}

export function GalleryUpload({ 
  images, 
  onChange, 
  bucket = 'public_media',
  folder = 'galleries'
}: GalleryUploadProps) {
  const [uploading, setUploading] = useState(false);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setUploading(true);
    const newImages: GalleryImage[] = [];

    try {
      for (const file of acceptedFiles) {
        if (!file.type.startsWith('image/')) continue;
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`${file.name} is too large (max 5MB)`);
          continue;
        }

        const fileExt = file.name.split('.').pop();
        const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(fileName, file);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          continue;
        }

        newImages.push({
          image_path: fileName,
          sort_order: images.length + newImages.length,
        });
      }

      if (newImages.length > 0) {
        onChange([...images, ...newImages]);
        toast.success(`${newImages.length} image(s) uploaded`);
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error('Failed to upload images');
    } finally {
      setUploading(false);
    }
  }, [bucket, folder, images, onChange]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'] },
    disabled: uploading,
  });

  const handleRemove = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    onChange(newImages.map((img, i) => ({ ...img, sort_order: i })));
  };

  const handleCaptionChange = (index: number, field: 'caption_en' | 'caption_ar' | 'credit', value: string) => {
    const newImages = [...images];
    newImages[index] = { ...newImages[index], [field]: value };
    onChange(newImages);
  };

  const getImageUrl = (path: string) => 
    `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;

  return (
    <div className="space-y-4">
      {/* Upload Zone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors',
          isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50',
          uploading && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input {...getInputProps()} />
        {uploading ? (
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Uploading...</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm">
              {isDragActive ? 'Drop images here' : 'Click or drag images to upload'}
            </p>
          </div>
        )}
      </div>

      {/* Image Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {images.map((image, index) => (
            <div key={image.image_path} className="relative group border rounded-lg overflow-hidden">
              <img
                src={getImageUrl(image.image_path)}
                alt={`Gallery ${index + 1}`}
                className="w-full h-32 object-cover"
              />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute top-1 end-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleRemove(index)}
              >
                <X className="h-3 w-3" />
              </Button>
              <div className="p-2 space-y-1">
                <Input
                  placeholder="Caption (EN)"
                  value={image.caption_en || ''}
                  onChange={(e) => handleCaptionChange(index, 'caption_en', e.target.value)}
                  className="h-7 text-xs"
                />
                <Input
                  placeholder="التعليق (AR)"
                  value={image.caption_ar || ''}
                  onChange={(e) => handleCaptionChange(index, 'caption_ar', e.target.value)}
                  className="h-7 text-xs"
                  dir="rtl"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
