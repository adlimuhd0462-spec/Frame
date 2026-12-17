export type ThemePresetId = 'sage' | 'espresso' | 'champagne' | 'slate';

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  accentHex: string;
  accentHoverHex: string;
  softBgHex: string;
  softBorderHex: string;
  textOnAccent: string;
}

export interface PhotoEvent {
  id?: string;
  event_slug: string;
  couple_names: string;
  event_title: string;
  wedding_date: string;
  theme_color: ThemePresetId | string;
  created_at?: string;
}

export type MediaType = 'image' | 'video';

export interface WeddingUpload {
  id: string;
  event_slug: string;
  guest_name: string;
  caption: string | null;
  media_url: string;
  media_urls?: string[];
  media_type: MediaType;
  storage_path: string;
  likes_count: number;
  created_at: string;
}

export type AppViewMode = 'feed' | 'qr' | 'admin' | 'owner';
