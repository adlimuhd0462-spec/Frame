import { useCallback, useEffect, useMemo, useState } from 'react';
import { QrCode, Settings, ShieldCheck } from 'lucide-react';
import type { AppViewMode, PhotoEvent, WeddingUpload } from './types';
import { resolveThemePreset } from './constants/themes';
import {
  DEFAULT_DEMO_EVENT,
  DEMO_EVENT_SLUG,
  getLikedUploadIds,
  saveLocalUpload,
  toggleLikedUploadId,
} from './data/demoData';
import {
  fetchEventBySlug,
  fetchUploadsBySlug,
  isSupabaseConfigured,
  supabase,
  updateUploadLikes,
} from './lib/supabase';
import { EventHeader, type MediaFilter } from './components/EventHeader';
import { GalleryGrid } from './components/GalleryGrid';
import { UploadModal } from './components/UploadModal';
import { LightboxModal } from './components/LightboxModal';
import { QrStandeeView } from './components/QrStandeeView';
import { AdminEditorView } from './components/AdminEditorView';
import { OwnerModerationView } from './components/OwnerModerationView';

interface RouteState {
  slug: string | null;
  mode: AppViewMode;
}

function parseRouteFromLocation(): RouteState {
  const params = new URLSearchParams(window.location.search);
  const rawSlug = params.get('c')?.trim().toLowerCase() || null;

  if (params.get('edit') === 'true') {
    return { slug: rawSlug, mode: 'admin' };
  }
  if (params.get('qr') === 'true') {
    return { slug: rawSlug, mode: 'qr' };
  }
  if (params.get('owner') === 'true') {
    return { slug: rawSlug, mode: 'owner' };
  }
  return { slug: rawSlug, mode: 'feed' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRouteFromLocation());
  const [event, setEvent] = useState<PhotoEvent | null>(DEFAULT_DEMO_EVENT);
  const [uploads, setUploads] = useState<WeddingUpload[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventNotFound, setEventNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<MediaFilter>('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [lightboxUploadId, setLightboxUploadId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => getLikedUploadIds());

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextSlug: string | null, nextMode: AppViewMode) => {
    const params = new URLSearchParams();
    if (nextSlug) {
      params.set('c', nextSlug);
    }
    if (nextMode === 'qr') params.set('qr', 'true');
    if (nextMode === 'owner') params.set('owner', 'true');
    if (nextMode === 'admin') params.set('edit', 'true');

    const query = params.toString();
    const nextUrl = query ? `/?${query}` : '/';
    window.history.pushState({}, '', nextUrl);
    setRoute({ slug: nextSlug, mode: nextMode });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const activeSlug = route.slug || DEMO_EVENT_SLUG;

  const loadEventAndUploads = useCallback(async () => {
    setLoading(true);
    setEventNotFound(false);
    setLoadError(null);

    try {
      if (!route.slug) {
        // No ?c= parameter: automatic fallback to clean default demo gallery
        const demoEvent = (await fetchEventBySlug(DEMO_EVENT_SLUG).catch(() => null)) || DEFAULT_DEMO_EVENT;
        const demoUploads = await fetchUploadsBySlug(DEMO_EVENT_SLUG);
        setEvent(demoEvent);
        setUploads(demoUploads);
        setLoading(false);
        return;
      }

      const foundEvent = await fetchEventBySlug(route.slug);
      if (!foundEvent) {
        setEvent(null);
        setUploads([]);
        setEventNotFound(true);
        setLoading(false);
        return;
      }

      setEvent(foundEvent);
      const eventUploads = await fetchUploadsBySlug(foundEvent.event_slug);
      setUploads(eventUploads);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load wedding gallery. Check your connection or Supabase setup.'
      );
      if (!route.slug) {
        setEvent(DEFAULT_DEMO_EVENT);
      }
    } finally {
      setLoading(false);
    }
  }, [route.slug]);

  useEffect(() => {
    loadEventAndUploads();
  }, [loadEventAndUploads]);

  // Live Realtime updates when Supabase is configured
  useEffect(() => {
    if (!supabase || !event?.event_slug) return;
    const slug = event.event_slug;

    const channel = supabase
      .channel(`wedding-wall-${slug}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'wedding_uploads',
          filter: `event_slug=eq.${slug}`,
        },
        (payload) => {
          const inserted = payload.new as WeddingUpload;
          setUploads((prev) => {
            if (prev.some((u) => u.id === inserted.id)) return prev;
            return [inserted, ...prev];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'wedding_uploads',
          filter: `event_slug=eq.${slug}`,
        },
        (payload) => {
          const updated = payload.new as WeddingUpload;
          setUploads((prev) =>
            prev.map((u) => (u.id === updated.id ? { ...u, likes_count: updated.likes_count } : u))
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'wedding_uploads',
          filter: `event_slug=eq.${slug}`,
        },
        (payload) => {
          const deletedId = (payload.old as { id?: string })?.id;
          if (deletedId) {
            setUploads((prev) => prev.filter((u) => u.id !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [event?.event_slug]);

  const handleToggleLike = async (target: WeddingUpload) => {
    const isNowLiked = toggleLikedUploadId(target.id);
    setLikedIds(getLikedUploadIds());

    const delta = isNowLiked ? 1 : -1;
    const nextLikes = Math.max(0, target.likes_count + delta);

    setUploads((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, likes_count: nextLikes } : u))
    );

    if (!isSupabaseConfigured) {
      saveLocalUpload({ ...target, likes_count: nextLikes });
      return;
    }

    try {
      await updateUploadLikes(target.id, nextLikes);
    } catch {
      // Revert optimistic update on failure
      toggleLikedUploadId(target.id);
      setLikedIds(getLikedUploadIds());
      setUploads((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, likes_count: target.likes_count } : u))
      );
    }
  };

  const handleUploaded = (newUpload: WeddingUpload) => {
    setUploads((prev) => [newUpload, ...prev.filter((u) => u.id !== newUpload.id)]);
    setFilter('all');
  };

  const handleDeleted = (deletedId: string) => {
    setUploads((prev) => prev.filter((u) => u.id !== deletedId));
    if (lightboxUploadId === deletedId) {
      setLightboxUploadId(null);
    }
  };

  const filteredUploads = useMemo(() => {
    if (filter === 'all') return uploads;
    return uploads.filter((u) => u.media_type === filter);
  }, [uploads, filter]);

  const photoCount = useMemo(
    () => uploads.filter((u) => u.media_type === 'image').length,
    [uploads]
  );
  const videoCount = useMemo(
    () => uploads.filter((u) => u.media_type === 'video').length,
    [uploads]
  );

  const activeEvent = event || DEFAULT_DEMO_EVENT;
  const theme = resolveThemePreset(activeEvent.theme_color);
  const lightboxUpload = useMemo(
    () => uploads.find((u) => u.id === lightboxUploadId) || null,
    [uploads, lightboxUploadId]
  );

  const isWideFeed = route.mode === 'feed' && !eventNotFound;

  return (
    <div className="min-h-screen bg-[#F2EFE9] md:py-0 print:bg-white print:min-h-0">
      <main
        className={`print-shell mx-auto min-h-screen bg-[#FAF8F5] text-stone-800 flex flex-col ${
          isWideFeed
            ? 'w-full max-w-[1200px] xl:border-x xl:border-stone-200/80 xl:shadow-[0_0_50px_rgba(28,25,23,0.04)]'
            : 'max-w-[520px] md:border-x md:border-stone-200/80 md:shadow-[0_0_50px_rgba(28,25,23,0.04)]'
        }`}
      >
        {route.mode === 'admin' ? (
          <AdminEditorView
            initialEvent={activeEvent}
            onEventSaved={(saved) => {
              setEvent(saved);
              setEventNotFound(false);
            }}
            onNavigateToSlug={(slug, extra) => navigate(slug, extra || 'feed')}
            onBackToWall={() => navigate(route.slug || activeEvent.event_slug, 'feed')}
          />
        ) : eventNotFound && !loading ? (
          <div className="px-6 py-16 text-center my-auto space-y-5 max-w-[520px] mx-auto">
            <h1 className="font-editorial text-3xl font-medium text-stone-900">
              Wedding Wall Not Found
            </h1>
            <p className="text-sm text-stone-500 max-w-xs mx-auto leading-relaxed">
              No wedding event was found for <code className="font-mono">?c={route.slug}</code>.
              Create it in the Admin Editor or explore the demo wall.
            </p>
            <div className="flex flex-col gap-2.5 max-w-xs mx-auto pt-2">
              <button
                type="button"
                onClick={() => navigate(null, 'feed')}
                style={{ backgroundColor: theme.accentHex, color: theme.textOnAccent }}
                className="min-h-[46px] px-5 rounded-xl text-sm font-medium cursor-pointer"
              >
                Open Demo Wedding Wall
              </button>
              <button
                type="button"
                onClick={() => navigate(route.slug, 'admin')}
                className="min-h-[46px] px-5 rounded-xl text-sm font-medium bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Create Event in Admin
              </button>
            </div>
          </div>
        ) : route.mode === 'qr' ? (
          <QrStandeeView
            event={activeEvent}
            theme={theme}
            onBackToWall={() => navigate(route.slug || activeEvent.event_slug, 'feed')}
          />
        ) : route.mode === 'owner' ? (
          <OwnerModerationView
            event={activeEvent}
            theme={theme}
            uploads={uploads}
            onDeleted={handleDeleted}
            onBackToWall={() => navigate(route.slug || activeEvent.event_slug, 'feed')}
          />
        ) : (
          <>
            <div className="w-full max-w-[520px] mx-auto">
              <EventHeader
                event={activeEvent}
                theme={theme}
                totalCount={uploads.length}
                photoCount={photoCount}
                videoCount={videoCount}
                filter={filter}
                onFilterChange={setFilter}
                onOpenUpload={() => setIsUploadOpen(true)}
                onOpenQrView={() => navigate(route.slug || activeEvent.event_slug, 'qr')}
              />
            </div>

            {loadError && (
              <div className="mx-auto w-full max-w-[520px] px-4 mt-4">
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {loadError}
                </div>
              </div>
            )}

            <div className="flex-1 w-full">
              <GalleryGrid
                uploads={filteredUploads}
                likedIds={likedIds}
                theme={theme}
                loading={loading}
                onSelectUpload={(u) => setLightboxUploadId(u.id)}
                onToggleLike={handleToggleLike}
                onOpenUpload={() => setIsUploadOpen(true)}
              />
            </div>

            <footer className="no-print w-full max-w-[520px] mx-auto px-5 py-6 mt-auto border-t border-stone-200/70 flex items-center justify-between gap-4 text-xs text-stone-500">
              <span className="truncate">{activeEvent.couple_names}</span>
              <div className="flex items-center gap-4 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate(route.slug || activeEvent.event_slug, 'qr')}
                  className="min-h-[40px] inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>QR Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(route.slug || activeEvent.event_slug, 'owner')}
                  className="min-h-[40px] inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Couple</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(route.slug || activeEvent.event_slug, 'admin')}
                  className="min-h-[40px] inline-flex items-center gap-1 hover:text-stone-900 transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Admin</span>
                </button>
              </div>
            </footer>
          </>
        )}

        <UploadModal
          isOpen={isUploadOpen}
          eventSlug={activeSlug}
          theme={theme}
          onClose={() => setIsUploadOpen(false)}
          onUploaded={handleUploaded}
        />

        <LightboxModal
          upload={lightboxUpload}
          uploads={filteredUploads}
          isLiked={lightboxUpload ? likedIds.has(lightboxUpload.id) : false}
          onClose={() => setLightboxUploadId(null)}
          onSelectUpload={(u) => setLightboxUploadId(u.id)}
          onToggleLike={handleToggleLike}
        />
      </main>
    </div>
  );
}
