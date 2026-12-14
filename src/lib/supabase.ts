import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { MediaType, PhotoEvent, WeddingUpload } from '../types';
import {
  DEFAULT_DEMO_EVENT,
  deleteLocalUpload,
  getLocalEvents,
  getLocalUploads,
  saveLocalEvent,
  saveLocalUpload,
} from '../data/demoData';
import { sanitizeFileName } from './mediaUtils';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const STORAGE_BUCKET = 'wedding-media';

export async function fetchEventBySlug(slug: string): Promise<PhotoEvent | null> {
  const normalized = slug.trim().toLowerCase();
  if (!supabase) {
    const local = getLocalEvents().find((e) => e.event_slug === normalized);
    return local || (normalized === DEFAULT_DEMO_EVENT.event_slug ? DEFAULT_DEMO_EVENT : null);
  }

  const { data, error } = await supabase
    .from('photo_events')
    .select('*')
    .eq('event_slug', normalized)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data as PhotoEvent | null;
}

export async function fetchAllEvents(): Promise<PhotoEvent[]> {
  if (!supabase) {
    return getLocalEvents();
  }

  const { data, error } = await supabase
    .from('photo_events')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return (data as PhotoEvent[]) || [];
}

export async function upsertPhotoEvent(event: PhotoEvent): Promise<PhotoEvent> {
  const payload = {
    event_slug: event.event_slug.trim().toLowerCase(),
    couple_names: event.couple_names.trim(),
    event_title: event.event_title.trim() || 'Wedding Celebration',
    wedding_date: event.wedding_date.trim(),
    theme_color: event.theme_color || 'sage',
  };

  if (!supabase) {
    return saveLocalEvent(payload);
  }

  const { data, error } = await supabase
    .from('photo_events')
    .upsert(payload, { onConflict: 'event_slug' })
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data as PhotoEvent;
}

export async function fetchUploadsBySlug(slug: string): Promise<WeddingUpload[]> {
  const normalized = slug.trim().toLowerCase();
  if (!supabase) {
    return getLocalUploads(normalized);
  }

  const { data, error } = await supabase
    .from('wedding_uploads')
    .select('*')
    .eq('event_slug', normalized)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return (data as WeddingUpload[]) || [];
}

export async function uploadWeddingMemory(params: {
  eventSlug: string;
  guestName: string;
  caption: string;
  file: File;
  mediaType: MediaType;
}): Promise<WeddingUpload> {
  const slug = params.eventSlug.trim().toLowerCase();
  const timestamp = Date.now();
  const safeName = sanitizeFileName(params.file.name);
  const storagePath = `${slug}/${timestamp}-${safeName}`;

  if (!supabase) {
    const mediaUrl = await fileToPreviewUrl(params.file);
    const localUpload: WeddingUpload = {
      id: `local-upload-${timestamp}`,
      event_slug: slug,
      guest_name: params.guestName.trim(),
      caption: params.caption.trim() || null,
      media_url: mediaUrl,
      media_type: params.mediaType,
      storage_path: storagePath,
      likes_count: 0,
      created_at: new Date().toISOString(),
    };
    saveLocalUpload(localUpload);
    return localUpload;
  }

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, params.file, {
      cacheControl: '3600',
      upsert: false,
      contentType: params.file.type || (params.mediaType === 'image' ? 'image/jpeg' : 'video/mp4'),
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data: publicUrlData } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(storagePath);

  const publicUrl = publicUrlData.publicUrl;

  const { data: insertedRow, error: insertError } = await supabase
    .from('wedding_uploads')
    .insert({
      event_slug: slug,
      guest_name: params.guestName.trim(),
      caption: params.caption.trim() || null,
      media_url: publicUrl,
      media_type: params.mediaType,
      storage_path: storagePath,
      likes_count: 0,
    })
    .select()
    .single();

  if (insertError) {
    // Clean up orphaned storage file if DB insert fails
    await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    throw new Error(insertError.message);
  }

  return insertedRow as WeddingUpload;
}

export async function updateUploadLikes(
  uploadId: string,
  nextCount: number
): Promise<void> {
  if (!supabase) {
    return;
  }

  const { error } = await supabase
    .from('wedding_uploads')
    .update({ likes_count: Math.max(0, nextCount) })
    .eq('id', uploadId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteWeddingMemory(upload: WeddingUpload): Promise<void> {
  if (!supabase) {
    deleteLocalUpload(upload.id);
    return;
  }

  if (upload.storage_path) {
    const { error: storageErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove([upload.storage_path]);
    if (storageErr) {
      throw new Error(storageErr.message);
    }
  }

  const { error: dbErr } = await supabase
    .from('wedding_uploads')
    .delete()
    .eq('id', upload.id);

  if (dbErr) {
    throw new Error(dbErr.message);
  }
}

async function fileToPreviewUrl(file: File): Promise<string> {
  if (file.size <= 1_800_000) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : URL.createObjectURL(file));
      reader.onerror = () => resolve(URL.createObjectURL(file));
      reader.readAsDataURL(file);
    });
  }
  return URL.createObjectURL(file);
}
