import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Heart, Play } from 'lucide-react';
import type { ThemePreset, WeddingUpload } from '../types';
import { extractMediaUrls, formatVideoDuration } from '../lib/mediaUtils';

interface GalleryGridProps {
  uploads: WeddingUpload[];
  likedIds: Set<string>;
  theme: ThemePreset;
  loading: boolean;
  onSelectUpload: (upload: WeddingUpload) => void;
  onToggleLike: (upload: WeddingUpload) => void;
  onOpenUpload: () => void;
}

function getColumnCountForWidth(width: number): number {
  if (width >= 1060) return 4;
  if (width >= 720) return 3;
  if (width >= 320) return 2;
  return 1;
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [columnCount, setColumnCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getColumnCountForWidth(Math.min(window.innerWidth, 1200)) : 2
  );
  const [aspectRatios, setAspectRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    const el = containerRef.current;
    const updateCols = (width: number) => {
      if (width > 0) {
        setColumnCount(getColumnCountForWidth(width));
      }
    };

    if (el && typeof ResizeObserver !== 'undefined') {
      updateCols(el.clientWidth);
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          updateCols(entry.contentRect.width);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    const onResize = () => updateCols(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleAspectMeasured = useCallback((id: string, width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    const ratio = height / width;
    setAspectRatios((prev) => {
      if (prev[id] && Math.abs(prev[id] - ratio) < 0.01) return prev;
      return { ...prev, [id]: ratio };
    });
  }, []);

  // Shortest-column greedy masonry distribution across independent vertical columns
  const columns = useMemo(() => {
    const cols: WeddingUpload[][] = Array.from({ length: columnCount }, () => []);
    const colHeights = new Array<number>(columnCount).fill(0);

    for (const item of uploads) {
      let shortestIdx = 0;
      for (let i = 1; i < columnCount; i++) {
        if (colHeights[i] < colHeights[shortestIdx]) {
          shortestIdx = i;
        }
      }

      cols[shortestIdx].push(item);

      const mediaAspect = aspectRatios[item.id] ?? (item.media_type === 'video' ? 1.25 : 1.18);
      const captionEstimate = item.caption ? Math.min(0.42, 0.14 + item.caption.length / 280) : 0;
      const footerEstimate = 0.22;
      colHeights[shortestIdx] += mediaAspect + captionEstimate + footerEstimate + 0.08;
    }

    return cols;
  }, [uploads, columnCount, aspectRatios]);

  if (loading) {
    const skeletonHeights = [230, 175, 255, 195, 220, 185, 240, 200];
    const skeletonCols: number[][] = Array.from({ length: columnCount }, () => []);
    skeletonHeights.forEach((h, idx) => {
      skeletonCols[idx % columnCount].push(h);
    });

    return (
      <div
        ref={containerRef}
        className="w-full px-3.5 sm:px-6 lg:px-8 py-6"
        aria-busy="true"
        aria-label="Loading memories"
      >
        <div className="flex items-start gap-3 sm:gap-4">
          {skeletonCols.map((col, colIdx) => (
            <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-3 sm:gap-4">
              {col.map((height, itemIdx) => (
                <div
                  key={itemIdx}
                  style={{ height: `${height}px` }}
                  className="w-full rounded-2xl bg-stone-200/60 animate-pulse"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (uploads.length === 0) {
    return (
      <div ref={containerRef} className="px-6 py-16 text-center max-w-[520px] mx-auto">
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
    <div ref={containerRef} className="w-full px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7">
      <div className="flex items-start gap-3 sm:gap-4">
        {columns.map((colItems, colIdx) => (
          <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-3 sm:gap-4">
            {colItems.map((item) => (
              <MemoryMasonryCard
                key={item.id}
                item={item}
                isLiked={likedIds.has(item.id)}
                theme={theme}
                measuredRatio={aspectRatios[item.id]}
                onAspectMeasured={handleAspectMeasured}
                onSelect={() => onSelectUpload(item)}
                onToggleLike={() => onToggleLike(item)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

interface MemoryMasonryCardProps {
  item: WeddingUpload;
  isLiked: boolean;
  theme: ThemePreset;
  measuredRatio?: number;
  onAspectMeasured: (id: string, width: number, height: number) => void;
  onSelect: () => void;
  onToggleLike: () => void;
}

const CAPTION_TRUNCATE_LENGTH = 96;

function MemoryMasonryCard({
  item,
  isLiked,
  theme,
  measuredRatio,
  onAspectMeasured,
  onSelect,
  onToggleLike,
}: MemoryMasonryCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [videoDurationLabel, setVideoDurationLabel] = useState<string>('0:15');
  const [captionExpanded, setCaptionExpanded] = useState(false);

  const photoUrls = useMemo(
    () => (item.media_type === 'image' ? extractMediaUrls(item.media_url, item.media_urls) : []),
    [item.media_type, item.media_url, item.media_urls]
  );

  const hasMultiplePhotos = photoUrls.length > 1;
  const safeIndex = activePhotoIndex < photoUrls.length ? activePhotoIndex : 0;
  const currentPhotoUrl = photoUrls[safeIndex] || item.media_url;

  const trimmedCaption = item.caption?.trim() || '';
  const isLongCaption = trimmedCaption.length > CAPTION_TRUNCATE_LENGTH;
  const displayedCaption =
    isLongCaption && !captionExpanded
      ? `${trimmedCaption.slice(0, CAPTION_TRUNCATE_LENGTH).trimEnd()}…`
      : trimmedCaption;

  const guestDisplayName = item.guest_name?.trim() || 'Anonymous Guest';

  return (
    <article className="w-full rounded-2xl overflow-hidden bg-[#FDFCFA] border border-stone-200/55 shadow-[0_1px_3px_rgba(28,25,23,0.03)] group">
      {/* Media Region */}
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
        className="relative block w-full bg-stone-200/35 overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
        aria-label={`View memory shared by ${guestDisplayName}`}
      >
        {item.media_type === 'video' ? (
          <div className="relative w-full">
            <video
              src={`${item.media_url}#t=0.1`}
              muted
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                const videoEl = e.currentTarget;
                if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
                  setVideoDurationLabel(formatVideoDuration(videoEl.duration));
                }
                if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
                  onAspectMeasured(item.id, videoEl.videoWidth, videoEl.videoHeight);
                }
              }}
              className="w-full h-auto block object-cover bg-stone-200/40"
            />

            {/* Subtle gradient scrim for icon legibility */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-stone-950/15 group-hover:bg-stone-950/20 transition-colors"
            />

            {/* Centred Play Button Overlay */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="w-11 h-11 rounded-full bg-[#FAF8F5]/92 text-stone-900 shadow-sm flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
              </span>
            </div>

            {/* Video Duration Corner Badge */}
            <span className="pointer-events-none absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-stone-900/65 backdrop-blur-xs text-[#FAF8F5] text-[11px] font-medium tabular-nums">
              {videoDurationLabel}
            </span>
          </div>
        ) : imgFailed ? (
          <div className="aspect-[3/4] w-full flex flex-col items-center justify-center p-4 bg-stone-100 text-stone-400 text-center">
            <Camera className="w-6 h-6 mb-2" aria-hidden="true" />
            <span className="text-xs text-stone-500 font-medium">{guestDisplayName}</span>
          </div>
        ) : (
          <div
            className="relative w-full bg-stone-200/35"
            style={{
              aspectRatio: measuredRatio ? String(1 / measuredRatio) : undefined,
              minHeight: imgLoaded ? undefined : '140px',
            }}
          >
            <img
              src={currentPhotoUrl}
              alt={
                trimmedCaption
                  ? `${guestDisplayName}: ${trimmedCaption}`
                  : `Wedding moment by ${guestDisplayName}`
              }
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onLoad={(e) => {
                setImgLoaded(true);
                const img = e.currentTarget;
                if (safeIndex === 0) {
                  onAspectMeasured(item.id, img.naturalWidth, img.naturalHeight);
                }
              }}
              onError={() => setImgFailed(true)}
              className={`w-full h-auto block object-cover transition-all duration-300 group-hover:scale-[1.015] ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />

            {/* Multi-photo counter badge (top-right) & inline stepper */}
            {hasMultiplePhotos && (
              <>
                <span className="pointer-events-none absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-stone-900/65 backdrop-blur-xs text-[#FAF8F5] text-[11px] font-medium tabular-nums">
                  {safeIndex + 1}/{photoUrls.length}
                </span>

                <button
                  type="button"
                  aria-label="Previous photo in memory"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePhotoIndex((prev) => (prev - 1 + photoUrls.length) % photoUrls.length);
                  }}
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-stone-900/45 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label="Next photo in memory"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePhotoIndex((prev) => (prev + 1) % photoUrls.length);
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-stone-900/45 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Card Body: Message + Guest Name & Heart Like */}
      <div className="p-3 sm:p-3.5">
        {trimmedCaption && (
          <div className="mb-2.5">
            <p className="text-[13px] text-stone-700 leading-[1.52] break-words">
              {displayedCaption}
            </p>
            {isLongCaption && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCaptionExpanded((prev) => !prev);
                }}
                style={{ color: theme.accentHex }}
                className="mt-1 text-[11.5px] font-medium hover:underline underline-offset-2 cursor-pointer"
              >
                {captionExpanded ? 'Show less' : 'Read full message'}
              </button>
            )}
          </div>
        )}

        <div
          className={`flex items-center justify-between gap-2 ${
            trimmedCaption ? 'pt-2 border-t border-stone-200/50' : ''
          }`}
        >
          <p className="text-[10.5px] uppercase tracking-[0.08em] font-medium text-stone-500 truncate min-w-0">
            {guestDisplayName}
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike();
            }}
            aria-pressed={isLiked}
            aria-label={`Heart memory by ${guestDisplayName}, current likes ${item.likes_count}`}
            className="min-h-[34px] min-w-[38px] -mr-1 -my-1 px-1.5 flex items-center justify-end gap-1 text-xs tabular-nums transition-colors cursor-pointer rounded-lg hover:bg-stone-100/80 shrink-0"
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
      </div>
    </article>
  );
}
