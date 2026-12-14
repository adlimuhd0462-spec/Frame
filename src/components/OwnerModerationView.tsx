import { useState } from 'react';
import { ArrowLeft, Download, Film, Heart, Loader2, Trash2 } from 'lucide-react';
import type { PhotoEvent, ThemePreset, WeddingUpload } from '../types';
import { downloadMediaFile, formatRelativeMemoryTime } from '../lib/mediaUtils';
import { deleteWeddingMemory } from '../lib/supabase';

interface OwnerModerationViewProps {
  event: PhotoEvent;
  theme: ThemePreset;
  uploads: WeddingUpload[];
  onDeleted: (deletedId: string) => void;
  onBackToWall: () => void;
}

export function OwnerModerationView({
  event,
  theme,
  uploads,
  onDeleted,
  onBackToWall,
}: OwnerModerationViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const photoCount = uploads.filter((u) => u.media_type === 'image').length;
  const videoCount = uploads.filter((u) => u.media_type === 'video').length;

  const handleDownload = async (item: WeddingUpload) => {
    setDownloadingId(item.id);
    const ext = item.media_type === 'video' ? 'mp4' : 'jpg';
    const guestSlug = item.guest_name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'guest';
    await downloadMediaFile(item.media_url, `${event.event_slug}-${guestSlug}-${item.id.slice(0, 6)}.${ext}`);
    setDownloadingId(null);
  };

  const handleConfirmDelete = async (item: WeddingUpload) => {
    setDeletingId(item.id);
    setErrorMsg(null);
    try {
      await deleteWeddingMemory(item);
      onDeleted(item.id);
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to delete item from storage/database.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="px-5 py-6 pb-14 min-h-screen space-y-6">
      <div className="flex items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <button
          type="button"
          onClick={onBackToWall}
          className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Guest Wall</span>
        </button>
        <span className="text-xs text-stone-500">Couple Moderation</span>
      </div>

      <div>
        <h1 className="font-editorial text-3xl font-medium text-stone-900">
          {event.couple_names}
        </h1>
        <p className="mt-1 text-xs text-stone-500">
          Download keepsake originals or remove unwanted uploads from the live wall.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {[
            { label: 'Total', value: uploads.length },
            { label: 'Photos', value: photoCount },
            { label: '15s Clips', value: videoCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-stone-200 rounded-xl px-3 py-3 text-center"
            >
              <p className="text-xl font-semibold text-stone-900 tabular-nums">{stat.value}</p>
              <p className="text-[11px] text-stone-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {uploads.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center">
          <p className="text-sm text-stone-600">No guest uploads yet for this event.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {uploads.map((item) => {
            const isConfirming = confirmDeleteId === item.id;
            const isDeleting = deletingId === item.id;
            const isDownloading = downloadingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white border border-stone-200 rounded-2xl p-3 flex gap-3.5 items-start"
              >
                <div className="w-20 h-24 rounded-xl overflow-hidden bg-stone-100 shrink-0 relative">
                  {item.media_type === 'video' ? (
                    <>
                      <video
                        src={item.media_url}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center">
                        <Film className="w-3 h-3" aria-hidden="true" />
                      </span>
                    </>
                  ) : (
                    <img
                      src={item.media_url}
                      alt={`Shared by ${item.guest_name}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 flex flex-col justify-between min-h-[96px]">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-stone-900 truncate">
                        {item.guest_name}
                      </p>
                      <span className="text-[11px] text-stone-400 tabular-nums inline-flex items-center gap-1 shrink-0">
                        <Heart className="w-3 h-3" aria-hidden="true" />
                        {item.likes_count}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400">
                      {formatRelativeMemoryTime(item.created_at)}
                    </p>
                    {item.caption && (
                      <p className="mt-1 text-xs text-stone-600 line-clamp-2 leading-snug">
                        {item.caption}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleConfirmDelete(item)}
                          className="min-h-[36px] px-3 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{isDeleting ? 'Removing...' : 'Confirm Delete'}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => handleDownload(item)}
                          style={{ color: theme.accentHex }}
                          className="min-h-[36px] px-3 rounded-lg text-xs font-medium bg-stone-100 hover:bg-stone-200/70 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isDownloading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Delete upload by ${item.guest_name}`}
                          className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
