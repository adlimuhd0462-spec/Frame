import { Camera, QrCode } from 'lucide-react';
import type { PhotoEvent, ThemePreset } from '../types';

export type MediaFilter = 'all' | 'image' | 'video';

interface EventHeaderProps {
  event: PhotoEvent;
  theme: ThemePreset;
  totalCount: number;
  photoCount: number;
  videoCount: number;
  filter: MediaFilter;
  onFilterChange: (next: MediaFilter) => void;
  onOpenUpload: () => void;
  onOpenQrView: () => void;
}

export function EventHeader({
  event,
  theme,
  totalCount,
  photoCount,
  videoCount,
  filter,
  onFilterChange,
  onOpenUpload,
  onOpenQrView,
}: EventHeaderProps) {
  return (
    <header className="px-5 pt-7 pb-5 border-b border-stone-200/80">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="text-xs tracking-wide text-stone-500 truncate">
          <span>{event.event_title || 'Wedding Celebration'}</span>
          {event.wedding_date && (
            <>
              <span className="mx-1.5 text-stone-300" aria-hidden="true">
                ·
              </span>
              <span>{event.wedding_date}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenQrView}
          className="min-h-[40px] px-2.5 -mr-2 flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700 rounded-lg"
          aria-label="Open printable venue QR card"
        >
          <QrCode className="w-4 h-4" aria-hidden="true" />
          <span>Table QR</span>
        </button>
      </div>

      <div className="text-center mb-6">
        <h1 className="font-editorial text-[2.5rem] leading-[1.08] font-medium text-stone-900 tracking-tight text-balance">
          {event.couple_names}
        </h1>
        <p className="mt-2.5 text-xs text-stone-500 tabular-nums">
          <span>
            {totalCount} {totalCount === 1 ? 'Shared Memory' : 'Shared Memories'}
          </span>
          <span className="mx-1.5 text-stone-300" aria-hidden="true">
            ·
          </span>
          <span>
            {photoCount} {photoCount === 1 ? 'Photo' : 'Photos'}
          </span>
          <span className="mx-1.5 text-stone-300" aria-hidden="true">
            ·
          </span>
          <span>
            {videoCount} {videoCount === 1 ? 'Clip' : 'Clips'}
          </span>
        </p>
      </div>

      <button
        type="button"
        onClick={onOpenUpload}
        style={{ backgroundColor: theme.accentHex, color: theme.textOnAccent }}
        className="w-full min-h-[48px] px-5 py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2.5 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800"
      >
        <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Share Photo / 15s Video</span>
      </button>

      <div
        className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-stone-200/70"
        role="tablist"
        aria-label="Filter wedding memories"
      >
        <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-200/60 w-full">
          {(
            [
              { id: 'all', label: `All (${totalCount})` },
              { id: 'image', label: `Photos (${photoCount})` },
              { id: 'video', label: `15s Videos (${videoCount})` },
            ] as const
          ).map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onFilterChange(tab.id)}
                className={`flex-1 min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                  isActive
                    ? 'bg-[#FAF8F5] text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
