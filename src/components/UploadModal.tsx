import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, Camera, Film, Loader2, RefreshCw, X } from 'lucide-react';
import type { MediaType, ThemePreset, WeddingUpload } from '../types';
import { compressPhotoToJpeg, validateVideoDuration } from '../lib/mediaUtils';
import { uploadWeddingMemory } from '../lib/supabase';

interface UploadModalProps {
  isOpen: boolean;
  eventSlug: string;
  theme: ThemePreset;
  onClose: () => void;
  onUploaded: (newUpload: WeddingUpload) => void;
}

export function UploadModal({
  isOpen,
  eventSlug,
  theme,
  onClose,
  onUploaded,
}: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [guestName, setGuestName] = useState('');
  const [caption, setCaption] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<MediaType | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [processingFile, setProcessingFile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, uploading, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const resetMediaSelection = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setMediaType(null);
    setPreviewUrl(null);
    setFileNote(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setProcessingFile(true);
    resetMediaSelection();

    try {
      if (file.type.startsWith('image/')) {
        const compressed = await compressPhotoToJpeg(file, 1400, 0.82);
        const url = URL.createObjectURL(compressed);
        const kb = Math.max(1, Math.round(compressed.size / 1024));
        setSelectedFile(compressed);
        setMediaType('image');
        setPreviewUrl(url);
        setFileNote(`Optimized photo · ${kb} KB`);
      } else if (file.type.startsWith('video/')) {
        const { valid, duration } = await validateVideoDuration(file, 15.5);
        if (!valid) {
          setErrorMsg('Please select or trim your video to 15 seconds or less');
          setProcessingFile(false);
          return;
        }
        const url = URL.createObjectURL(file);
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        setSelectedFile(file);
        setMediaType('video');
        setPreviewUrl(url);
        setFileNote(`${duration.toFixed(1)}s video clip · ${mb} MB`);
      } else {
        setErrorMsg('Please select a photo or a short video clip.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to process the selected media file. Please try again.'
      );
    } finally {
      setProcessingFile(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !mediaType || uploading) return;

    const trimmedName = guestName.trim();
    if (!trimmedName) {
      setErrorMsg('Please enter your name so the couple knows who shared this.');
      return;
    }

    setErrorMsg(null);
    setUploading(true);

    try {
      const created = await uploadWeddingMemory({
        eventSlug,
        guestName: trimmedName,
        caption,
        file: selectedFile,
        mediaType,
      });
      onUploaded(created);
      setCaption('');
      resetMediaSelection();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Upload failed. Please check your connection and try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      onClick={() => {
        if (!uploading) onClose();
      }}
    >
      <div
        className="w-full max-w-[520px] bg-[#FAF8F5] text-stone-800 rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-2xl border border-stone-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-stone-200/70">
          <h2 id="upload-modal-title" className="font-editorial text-2xl font-medium text-stone-900">
            Share a Wedding Memory
          </h2>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close upload dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-stone-500 hover:text-stone-900 rounded-full transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            className="hidden"
            id="wedding-media-input"
          />

          {!previewUrl ? (
            <label
              htmlFor="wedding-media-input"
              className="flex flex-col items-center justify-center w-full min-h-[180px] px-4 py-7 border border-dashed border-stone-300 rounded-2xl bg-white hover:bg-stone-50 transition-colors cursor-pointer text-center"
            >
              {processingFile ? (
                <>
                  <Loader2 className="w-7 h-7 text-stone-500 animate-spin mb-2" aria-hidden="true" />
                  <span className="text-sm font-medium text-stone-700">
                    Preparing your memory...
                  </span>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3 text-stone-600 mb-3">
                    <Camera className="w-6 h-6" aria-hidden="true" />
                    <span className="text-stone-300">/</span>
                    <Film className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-medium text-stone-900">
                    Tap to choose or capture photo / video
                  </span>
                  <span className="mt-1 text-xs text-stone-500">
                    Photos auto-compress for fast upload · Videos up to 15 seconds
                  </span>
                </>
              )}
            </label>
          ) : (
            <div className="relative rounded-2xl overflow-hidden bg-stone-900 border border-stone-200">
              {mediaType === 'video' ? (
                <video
                  src={previewUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  className="w-full max-h-[300px] object-contain mx-auto bg-black"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Selected wedding memory preview"
                  className="w-full max-h-[300px] object-contain mx-auto bg-stone-100"
                />
              )}

              <div className="px-3.5 py-2.5 bg-white border-t border-stone-200 flex items-center justify-between gap-2">
                <span className="text-xs text-stone-500 truncate">{fileNote}</span>
                <label
                  htmlFor="wedding-media-input"
                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 cursor-pointer rounded-lg hover:bg-stone-100 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Change</span>
                </label>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="guest-name" className="block text-xs font-medium text-stone-700 mb-1.5">
              Your Name
            </label>
            <input
              id="guest-name"
              type="text"
              required
              maxLength={60}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="e.g. Nadia & Faris"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-500"
            />
          </div>

          <div>
            <label htmlFor="guest-caption" className="block text-xs font-medium text-stone-700 mb-1.5">
              Wish or Caption <span className="text-stone-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="guest-caption"
              rows={2}
              maxLength={220}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Leave a short note for the newlyweds..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-500 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={!selectedFile || processingFile || uploading}
            style={{ backgroundColor: theme.accentHex, color: theme.textOnAccent }}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-opacity disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Uploading memory...</span>
              </>
            ) : (
              <span>Post to Wedding Wall</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
