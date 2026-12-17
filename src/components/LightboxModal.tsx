import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, X } from 'lucide-react';
import type { WeddingUpload } from '../types';
import { extractMediaUrls, formatRelativeMemoryTime } from '../lib/mediaUtils';

interface LightboxModalProps {
  upload: WeddingUpload | null;
  uploads: WeddingUpload[];
  isLiked: boolean;
  onClose: () => void;
  onSelectUpload: (upload: WeddingUpload) => void;
  onToggleLike: (upload: WeddingUpload) => void;
}

export function LightboxModal({
  upload,
  uploads,
  isLiked,
  onClose,
  onSelectUpload,
  onToggleLike,
}: LightboxModalProps) {
  const [photoIdx, setPhotoIdx] = useState(0);

  const currentIndex = upload ? uploads.findIndex((u) => u.id === upload.id) : -1;
  const hasPrevMemory = currentIndex > 0;
  const hasNextMemory = currentIndex >= 0 && currentIndex < uploads.length - 1;

  const photoUrls = useMemo(
    () => (upload && upload.media_type === 'image' ? extractMediaUrls(upload.media_url, upload.media_urls) : []),
    [upload]
  );

  useEffect(() => {
    setPhotoIdx(0);
  }, [upload?.id]);

  useEffect(() => {
    if (!upload) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        if (photoUrls.length > 1 && photoIdx > 0) {
          setPhotoIdx((i) => i - 1);
        } else if (hasPrevMemory) {
          onSelectUpload(uploads[currentIndex - 1]);
        }
      }
      if (e.key === 'ArrowRight') {
        if (photoUrls.length > 1 && photoIdx < photoUrls.length - 1) {
          setPhotoIdx((i) => i + 1);
        } else if (hasNextMemory) {
          onSelectUpload(uploads[currentIndex + 1]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [upload, currentIndex, hasPrevMemory, hasNextMemory, uploads, photoUrls.length, photoIdx, onClose, onSelectUpload]);

  if (!upload) return null;

  const timeLabel = formatRelativeMemoryTime(upload.created_at);
  const guestDisplayName = upload.guest_name?.trim() || 'Anonymous Guest';
  const activePhotoUrl = photoUrls[photoIdx] || upload.media_url;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/95 text-[#FAF8F5] flex flex-col justify-between"
      role="dialog"
      aria-modal="true"
      aria-label={`Memory shared by ${guestDisplayName}`}
      onClick={onClose}
    >
      <div
        className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{guestDisplayName}</p>
            {timeLabel && <p className="text-xs text-stone-400">{timeLabel}</p>}
          </div>
          {photoUrls.length > 1 && (
            <span className="text-xs text-stone-400 tabular-nums shrink-0">
              {photoIdx + 1} / {photoUrls.length}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close fullscreen view"
          className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div
        className="relative flex-1 flex items-center justify-center px-3 py-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {(hasPrevMemory || (photoUrls.length > 1 && photoIdx > 0)) && (
          <button
            type="button"
            onClick={() => {
              if (photoUrls.length > 1 && photoIdx > 0) {
                setPhotoIdx((i) => i - 1);
              } else if (hasPrevMemory) {
                onSelectUpload(uploads[currentIndex - 1]);
              }
            }}
            aria-label="Previous"
            className="absolute left-3 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        {upload.media_type === 'video' ? (
          <video
            key={upload.id}
            src={upload.media_url}
            controls
            autoPlay
            loop
            playsInline
            className="max-h-[72vh] max-w-full rounded-xl bg-black"
          />
        ) : (
          <img
            src={activePhotoUrl}
            alt={upload.caption || `Wedding photo by ${guestDisplayName}`}
            referrerPolicy="no-referrer"
            className="max-h-[72vh] max-w-full object-contain rounded-xl"
          />
        )}

        {(hasNextMemory || (photoUrls.length > 1 && photoIdx < photoUrls.length - 1)) && (
          <button
            type="button"
            onClick={() => {
              if (photoUrls.length > 1 && photoIdx < photoUrls.length - 1) {
                setPhotoIdx((i) => i + 1);
              } else if (hasNextMemory) {
                onSelectUpload(uploads[currentIndex + 1]);
              }
            }}
            aria-label="Next"
            className="absolute right-3 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className="px-5 py-4 border-t border-white/10 flex items-center justify-between gap-4 max-w-[520px] w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm text-stone-200 leading-relaxed flex-1">
          {upload.caption || <span className="text-stone-400 italic">Shared on the wedding wall</span>}
        </p>

        <button
          type="button"
          onClick={() => onToggleLike(upload)}
          aria-pressed={isLiked}
          className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 flex items-center gap-2 text-sm tabular-nums transition-colors cursor-pointer shrink-0"
        >
          <Heart
            className="w-4 h-4"
            style={{
              color: isLiked ? '#F87171' : '#FAF8F5',
              fill: isLiked ? '#F87171' : 'none',
            }}
            aria-hidden="true"
          />
          <span>{upload.likes_count}</span>
        </button>
      </div>
    </div>
  );
}
