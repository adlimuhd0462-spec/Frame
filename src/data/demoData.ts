import type { PhotoEvent, WeddingUpload } from '../types';

export const DEMO_EVENT_SLUG = 'sufia-adli';

export const DEFAULT_DEMO_EVENT: PhotoEvent = {
  id: 'demo-event-sufia-adli',
  event_slug: DEMO_EVENT_SLUG,
  couple_names: 'Sufia & Adli',
  event_title: 'The Garden Reception',
  wedding_date: 'December 14, 2026',
  theme_color: 'sage',
  created_at: '2026-12-14T08:00:00.000Z',
};

export const DEFAULT_DEMO_UPLOADS: WeddingUpload[] = [
  {
    id: 'demo-1',
    event_slug: DEMO_EVENT_SLUG,
    guest_name: 'Nadia Rahman',
    caption: 'Right as the golden hour hit the garden arch. Wishing you both a lifetime of calm mornings and loud laughter.',
    media_url: '/src/assets/images/wedding_ceremony_floral_1797236053561.jpg',
    media_type: 'image',
    storage_path: 'demo/ceremony.jpg',
    likes_count: 24,
    created_at: '2026-12-14T16:40:00.000Z',
  },
  {
    id: 'demo-2',
    event_slug: DEMO_EVENT_SLUG,
    guest_name: 'Daniel & Mei',
    caption: 'The candlelight across the long tables looked straight out of a film.',
    media_url: '/src/assets/images/wedding_dinner_candlelight_1797236052941.jpg',
    media_type: 'image',
    storage_path: 'demo/dinner.jpg',
    likes_count: 18,
    created_at: '2026-12-14T18:15:00.000Z',
  },
  {
    id: 'demo-3',
    event_slug: DEMO_EVENT_SLUG,
    guest_name: 'Aisha Karim',
    caption: 'Quiet moment by the window before walking down the aisle.',
    media_url: '/src/assets/images/wedding_bouquet_portrait_1797236055163.jpg',
    media_type: 'image',
    storage_path: 'demo/bouquet.jpg',
    likes_count: 31,
    created_at: '2026-12-14T15:50:00.000Z',
  },
  {
    id: 'demo-4',
    event_slug: DEMO_EVENT_SLUG,
    guest_name: 'Tariq & Sara',
    caption: 'Cheers to the newlyweds! Best toast of the night.',
    media_url: '/src/assets/images/wedding_champagne_toast_1797236055031.jpg',
    media_type: 'image',
    storage_path: 'demo/toast.jpg',
    likes_count: 15,
    created_at: '2026-12-14T19:05:00.000Z',
  },
  {
    id: 'demo-5',
    event_slug: DEMO_EVENT_SLUG,
    guest_name: 'Hana Lim',
    caption: 'Too pretty to cut — ranunculus and olive branches.',
    media_url: '/src/assets/images/wedding_cake_floral_1797236053775.jpg',
    media_type: 'image',
    storage_path: 'demo/cake.jpg',
    likes_count: 21,
    created_at: '2026-12-14T19:45:00.000Z',
  },
];

const LOCAL_EVENTS_KEY = 'vowframe_demo_events_v1';
const LOCAL_UPLOADS_KEY = 'vowframe_demo_uploads_v1';
const LOCAL_LIKED_IDS_KEY = 'vowframe_liked_ids_v1';

export function getLocalEvents(): PhotoEvent[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [DEFAULT_DEMO_EVENT];
    const parsed = JSON.parse(raw) as PhotoEvent[];
    return parsed.length > 0 ? parsed : [DEFAULT_DEMO_EVENT];
  } catch {
    return [DEFAULT_DEMO_EVENT];
  }
}

export function saveLocalEvent(event: PhotoEvent): PhotoEvent {
  const existing = getLocalEvents();
  const normalizedSlug = event.event_slug.trim().toLowerCase();
  const nextEvent: PhotoEvent = {
    ...event,
    event_slug: normalizedSlug,
    id: event.id || `local-${normalizedSlug}`,
    created_at: event.created_at || new Date().toISOString(),
  };
  const idx = existing.findIndex((e) => e.event_slug === normalizedSlug);
  const updated = idx >= 0
    ? existing.map((e, i) => (i === idx ? nextEvent : e))
    : [nextEvent, ...existing];
  try {
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return nextEvent;
}

export function getLocalUploads(eventSlug: string): WeddingUpload[] {
  try {
    const raw = localStorage.getItem(LOCAL_UPLOADS_KEY);
    if (!raw) {
      return eventSlug === DEMO_EVENT_SLUG ? DEFAULT_DEMO_UPLOADS : [];
    }
    const parsed = JSON.parse(raw) as WeddingUpload[];
    const matching = parsed.filter((u) => u.event_slug === eventSlug);
    if (matching.length === 0 && eventSlug === DEMO_EVENT_SLUG) {
      return DEFAULT_DEMO_UPLOADS;
    }
    return matching;
  } catch {
    return eventSlug === DEMO_EVENT_SLUG ? DEFAULT_DEMO_UPLOADS : [];
  }
}

export function saveLocalUpload(upload: WeddingUpload): void {
  try {
    const raw = localStorage.getItem(LOCAL_UPLOADS_KEY);
    const existing: WeddingUpload[] = raw ? JSON.parse(raw) : [...DEFAULT_DEMO_UPLOADS];
    const updated = [upload, ...existing.filter((u) => u.id !== upload.id)];
    localStorage.setItem(LOCAL_UPLOADS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore localStorage quota errors (e.g., large local video data URLs)
  }
}

export function deleteLocalUpload(id: string): void {
  try {
    const raw = localStorage.getItem(LOCAL_UPLOADS_KEY);
    const existing: WeddingUpload[] = raw ? JSON.parse(raw) : [...DEFAULT_DEMO_UPLOADS];
    const updated = existing.filter((u) => u.id !== id);
    localStorage.setItem(LOCAL_UPLOADS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
}

export function getLikedUploadIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LOCAL_LIKED_IDS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function toggleLikedUploadId(id: string): boolean {
  const current = getLikedUploadIds();
  let isNowLiked = false;
  if (current.has(id)) {
    current.delete(id);
    isNowLiked = false;
  } else {
    current.add(id);
    isNowLiked = true;
  }
  try {
    localStorage.setItem(LOCAL_LIKED_IDS_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // Ignore
  }
  return isNowLiked;
}
