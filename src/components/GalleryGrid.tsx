import { useState } from 'react';
import { Camera, Film, Heart } from 'lucide-react';
import type { ThemePreset, WeddingUpload } from '../types';

interface GalleryGridProps {
  uploads: WeddingUpload[];
  likedIds: Set<string>;
  theme: ThemePreset;
  loading: boolean;
  onSelectUpload: (upload: WeddingUpload) => void;
  onToggleLike: (upload: WeddingUpload) => void;
  onOpenUpload: () => void;
}

export function GalleryGrid({
  uploads,
  likedIds,
  theme,
  loading,
  onSelectUpload,
  onToggleLike,
  onOpenUpload,
}: GalleryGridProps) {
  if (loading) {
    return (
      <div className="px-4 py-6 columns-2 gap-3" aria-busy="true" aria-label="Loading memories">
        {[210, 165, 195, 225].map((height, idx) => (
          <div
            key={idx}
            style={{ height: `${height}px` }}
            className="mb-3 break-inside-avoid rounded-2xl bg-stone-200/70 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (uploads.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <div className="w-12 h-12 rounded-full bg-stone-200/70 flex items-center justify-center mx-auto mb-4 text-stone-500">
          <Camera className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="font-editorial text-2xl font-medium text-stone-900">
          Be the first to share a moment
        </h2>
        <p className="mt-2 text-sm text-stone-500 max-w-xs mx-auto leading-relaxed">
          Candid photos and 15-second clips captured here appear live on the wedding wall.
        </p>
        <button
          type="button"
          onClick={onOpenUpload}
          style={{ backgroundColor: theme.accentHex, color: theme.textOnAccent }}
          className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer hover:opacity-95 transition-opacity"
        >
          <Camera className="w-4 h-4" aria-hidden="true" />
          <span>Capture First Memory</span>
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 py-5 columns-2 gap-3">
      {uploads.map((item) => (
        <GalleryCard
          key={item.id}
          item={item}
          isLiked={likedIds.has(item.id)}
          theme={theme}
          onSelect={() => onSelectUpload(item)}
          onToggleLike={() => onToggleLike(item)}
        />
      ))}
    </div>
  );
}

interface GalleryCardProps {
  item: WeddingUpload;
  isLiked: boolean;
  theme: ThemePreset;
  onSelect: () => void;
  onToggleLike: () => void;
}

function GalleryCard({ item, isLiked, theme, onSelect, onToggleLike }: GalleryCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="mb-3 break-inside-avoid rounded-2xl overflow-hidden bg-white border border-stone-200/80 shadow-[0_1px_4px_rgba(28,25,23,0.04)] group">
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        className="relative block w-full bg-stone-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
        aria-label={`View memory shared by ${item.guest_name}`}
      >
        {item.media_type === 'video' ? (
          <div className="relative">
            <video
              src={item.media_url}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              className="w-full h-auto block object-cover max-h-[340px]"
            />
            <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/55 backdrop-blur-xs flex items-center justify-center text-white">
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          </div>
        ) : imgFailed ? (
          <div className="aspect-[3/4] w-full flex flex-col items-center justify-center p-4 bg-stone-100 text-stone-400 text-center">
            <Camera className="w-6 h-6 mb-2" aria-hidden="true" />
            <span className="text-xs text-stone-500 font-medium">{item.guest_name}</span>
          </div>
        ) : (
          <img
            src={item.media_url}
            alt={item.caption ? `${item.guest_name}: ${item.caption}` : `Wedding moment by ${item.guest_name}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-auto block object-cover transition-transform duration-300 group-hover:scale-[1.015]"
          />
        )}
      </div>

      <div className="px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-stone-800 truncate">{item.guest_name}</p>
          {item.caption && (
            <p className="text-[11px] text-stone-500 line-clamp-2 mt-0.5 leading-snug">
              {item.caption}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike();
          }}
          aria-pressed={isLiked}
          aria-label={`Heart memory by ${item.guest_name}, current likes ${item.likes_count}`}
          className="min-h-[38px] min-w-[44px] -mr-1.5 px-1.5 flex items-center justify-end gap-1 text-xs tabular-nums transition-colors cursor-pointer rounded-lg hover:bg-stone-100"
        >
          <Heart
            className="w-3.5 h-3.5 transition-transform active:scale-125"
            style={{
              color: isLiked ? '#B91C1C' : theme.accentHex,
              fill: isLiked ? '#B91C1C' : 'none',
            }}
            aria-hidden="true"
          />
          <span className={isLiked ? 'text-stone-900 font-medium' : 'text-stone-500'}>
            {item.likes_count}
          </span>
        </button>
      </div>
    </article>
  );
}
