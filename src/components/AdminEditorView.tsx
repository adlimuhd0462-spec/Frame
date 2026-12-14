import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  ExternalLink,
  Lock,
  Plus,
  Save,
} from 'lucide-react';
import type { PhotoEvent, ThemePresetId } from '../types';
import { THEME_PRESETS, resolveThemePreset } from '../constants/themes';
import { SUPABASE_SETUP_SQL } from '../constants/supabaseSql';
import { fetchAllEvents, isSupabaseConfigured, upsertPhotoEvent } from '../lib/supabase';
import { slugifyEventName } from '../lib/mediaUtils';

const ADMIN_PIN = '1234';

interface AdminEditorViewProps {
  initialEvent: PhotoEvent;
  onEventSaved: (saved: PhotoEvent) => void;
  onNavigateToSlug: (slug: string, extra?: 'qr' | 'owner') => void;
  onBackToWall: () => void;
}

export function AdminEditorView({
  initialEvent,
  onEventSaved,
  onNavigateToSlug,
  onBackToWall,
}: AdminEditorViewProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [eventsList, setEventsList] = useState<PhotoEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  const [eventSlug, setEventSlug] = useState(initialEvent.event_slug);
  const [coupleNames, setCoupleNames] = useState(initialEvent.couple_names);
  const [eventTitle, setEventTitle] = useState(initialEvent.event_title);
  const [weddingDate, setWeddingDate] = useState(initialEvent.wedding_date);
  const [themeColor, setThemeColor] = useState<ThemePresetId>(
    (initialEvent.theme_color as ThemePresetId) || 'sage'
  );
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(true);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSqlPreview, setShowSqlPreview] = useState(false);

  useEffect(() => {
    if (!unlocked) return;
    setLoadingEvents(true);
    fetchAllEvents()
      .then((rows) => {
        setEventsList(rows);
      })
      .catch(() => {
        // Keep current form usable even if table isn't created yet
      })
      .finally(() => setLoadingEvents(false));
  }, [unlocked]);

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setUnlocked(true);
      setPinError(null);
    } else {
      setPinError('Incorrect PIN. Please enter the 4-digit admin PIN.');
      setPinInput('');
    }
  };

  const handleSelectExistingEvent = (ev: PhotoEvent) => {
    setIsCreatingNew(false);
    setSlugManuallyEdited(true);
    setEventSlug(ev.event_slug);
    setCoupleNames(ev.couple_names);
    setEventTitle(ev.event_title);
    setWeddingDate(ev.wedding_date);
    setThemeColor((ev.theme_color as ThemePresetId) || 'sage');
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleStartNewEvent = () => {
    setIsCreatingNew(true);
    setSlugManuallyEdited(false);
    setEventSlug('');
    setCoupleNames('');
    setEventTitle('The Wedding Reception');
    setWeddingDate('');
    setThemeColor('sage');
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleCoupleNamesChange = (val: string) => {
    setCoupleNames(val);
    if (isCreatingNew && !slugManuallyEdited) {
      setEventSlug(slugifyEventName(val));
    }
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedSlug = slugifyEventName(eventSlug);
    if (!cleanedSlug) {
      setSaveError('Please provide a valid URL slug (letters and hyphens only).');
      return;
    }
    if (!coupleNames.trim()) {
      setSaveError('Please enter the couple names.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const saved = await upsertPhotoEvent({
        event_slug: cleanedSlug,
        couple_names: coupleNames.trim(),
        event_title: eventTitle.trim() || 'Wedding Celebration',
        wedding_date: weddingDate.trim() || 'Wedding Day',
        theme_color: themeColor,
      });

      setEventSlug(saved.event_slug);
      setIsCreatingNew(false);
      setSlugManuallyEdited(true);
      setEventsList((prev) => {
        const idx = prev.findIndex((item) => item.event_slug === saved.event_slug);
        if (idx >= 0) return prev.map((item, i) => (i === idx ? saved : item));
        return [saved, ...prev];
      });
      onEventSaved(saved);
      setSaveMessage(
        isSupabaseConfigured
          ? 'Saved to Supabase.'
          : 'Saved locally (connect Supabase env vars for cloud sync).'
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save event. Check Supabase SQL setup.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    }
  };

  const activeTheme = resolveThemePreset(themeColor);
  const safeSlug = slugifyEventName(eventSlug) || initialEvent.event_slug;
  const origin = window.location.origin;
  const guestUrl = `${origin}/?c=${encodeURIComponent(safeSlug)}`;
  const qrUrl = `${origin}/?c=${encodeURIComponent(safeSlug)}&qr=true`;
  const ownerUrl = `${origin}/?c=${encodeURIComponent(safeSlug)}&owner=true`;

  if (!unlocked) {
    return (
      <div className="px-5 py-8 min-h-screen flex flex-col">
        <div className="mb-8">
          <button
            type="button"
            onClick={onBackToWall}
            className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Wall</span>
          </button>
        </div>

        <div className="my-auto pb-16 max-w-sm mx-auto w-full">
          <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-xs text-center">
            <div className="w-11 h-11 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-4 text-stone-700">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-editorial text-3xl font-medium text-stone-900">
              Master Admin Editor
            </h1>
            <p className="mt-1.5 text-xs text-stone-500">
              Enter your 4-digit PIN to create or edit wedding events.
            </p>

            <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError(null);
                }}
                placeholder="••••"
                aria-label="Admin PIN"
                className="w-full min-h-[52px] text-center tracking-[0.5em] text-xl font-medium rounded-xl bg-[#FAF8F5] border border-stone-300 text-stone-900 focus:outline-none focus:border-stone-700"
              />

              {pinError && (
                <p role="alert" className="text-xs text-red-700">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                style={{ backgroundColor: activeTheme.accentHex, color: activeTheme.textOnAccent }}
                className="w-full min-h-[48px] rounded-xl text-sm font-medium cursor-pointer hover:opacity-95 transition-opacity"
              >
                Unlock Editor
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 py-6 pb-14 min-h-screen space-y-6">
      <div className="flex items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <button
          type="button"
          onClick={onBackToWall}
          className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Wall</span>
        </button>
        <span className="text-xs text-stone-500">
          {isSupabaseConfigured ? 'Supabase Connected' : 'Local Preview Mode'}
        </span>
      </div>

      <div>
        <h1 className="font-editorial text-3xl font-medium text-stone-900">
          Wedding Event Editor
        </h1>
        <p className="mt-1 text-xs text-stone-500">
          Configure couple details, theme preset, and shareable venue links.
        </p>
      </div>

      {/* Event Switcher */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-stone-700">Select or Create Event</span>
          <button
            type="button"
            onClick={handleStartNewEvent}
            className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-stone-700 hover:bg-stone-100 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Wedding</span>
          </button>
        </div>

        {loadingEvents ? (
          <p className="text-xs text-stone-400">Loading saved weddings...</p>
        ) : eventsList.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {eventsList.map((ev) => {
              const selected = !isCreatingNew && ev.event_slug === eventSlug;
              return (
                <button
                  key={ev.event_slug}
                  type="button"
                  onClick={() => handleSelectExistingEvent(ev)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-stone-900 text-[#FAF8F5] border-stone-900'
                      : 'bg-[#FAF8F5] text-stone-700 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {ev.couple_names}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-stone-500">
            No saved events yet — fill the form below to create your first wedding wall.
          </p>
        )}
      </div>

      {/* Event Form */}
      <form
        onSubmit={handleSaveEvent}
        className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
      >
        <div>
          <label htmlFor="admin-couple-names" className="block text-xs font-medium text-stone-700 mb-1.5">
            Couple Names
          </label>
          <input
            id="admin-couple-names"
            type="text"
            required
            value={coupleNames}
            onChange={(e) => handleCoupleNamesChange(e.target.value)}
            placeholder="e.g. Sufia & Adli"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-stone-600"
          />
        </div>

        <div>
          <label htmlFor="admin-event-slug" className="block text-xs font-medium text-stone-700 mb-1.5">
            Event URL Slug <span className="text-stone-400 font-normal">(?c=slug)</span>
          </label>
          <input
            id="admin-event-slug"
            type="text"
            required
            value={eventSlug}
            onChange={(e) => {
              setSlugManuallyEdited(true);
              setEventSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
            }}
            placeholder="e.g. sufia-adli"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200 text-sm font-mono text-stone-900 focus:outline-none focus:border-stone-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="admin-event-title" className="block text-xs font-medium text-stone-700 mb-1.5">
              Event Title
            </label>
            <input
              id="admin-event-title"
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="The Garden Reception"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-stone-600"
            />
          </div>

          <div>
            <label htmlFor="admin-wedding-date" className="block text-xs font-medium text-stone-700 mb-1.5">
              Wedding Date
            </label>
            <input
              id="admin-wedding-date"
              type="text"
              required
              value={weddingDate}
              onChange={(e) => setWeddingDate(e.target.value)}
              placeholder="December 14, 2026"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-stone-600"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-stone-700 mb-2">Theme Preset</span>
          <div className="grid grid-cols-2 gap-2.5">
            {Object.values(THEME_PRESETS).map((preset) => {
              const active = themeColor === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setThemeColor(preset.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-stone-900 bg-stone-50 text-stone-900'
                      : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: preset.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {saveError && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
            {saveError}
          </p>
        )}

        {saveMessage && (
          <p className="text-xs text-stone-700 bg-stone-100 border border-stone-200 rounded-xl px-3.5 py-2.5">
            {saveMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          style={{ backgroundColor: activeTheme.accentHex, color: activeTheme.textOnAccent }}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving event...' : 'Save Wedding Event'}</span>
        </button>
      </form>

      {/* Shareable Links */}
      <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3.5">
        <h2 className="font-editorial text-2xl font-medium text-stone-900">
          Shareable Event Links
        </h2>

        {(
          [
            {
              key: 'guest',
              label: 'Guest Upload Link',
              url: guestUrl,
              onOpen: () => onNavigateToSlug(safeSlug),
            },
            {
              key: 'qr',
              label: 'Venue QR Card Link',
              url: qrUrl,
              onOpen: () => onNavigateToSlug(safeSlug, 'qr'),
            },
            {
              key: 'owner',
              label: 'Couple Owner Link',
              url: ownerUrl,
              onOpen: () => onNavigateToSlug(safeSlug, 'owner'),
            },
          ] as const
        ).map((item) => (
          <div
            key={item.key}
            className="p-3 rounded-xl bg-[#FAF8F5] border border-stone-200/80 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-stone-800">{item.label}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={item.onOpen}
                  className="min-h-[34px] px-2.5 rounded-lg text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(item.key, item.url)}
                  className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium bg-white border border-stone-200 text-stone-800 hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === item.key ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <p className="text-[11px] font-mono text-stone-500 break-all">{item.url}</p>
          </div>
        ))}
      </section>

      {/* Supabase Setup SQL */}
      <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-stone-900">
              Supabase Database &amp; Storage
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Creates <code className="font-mono">photo_events</code>,{' '}
              <code className="font-mono">wedding_uploads</code>, and public{' '}
              <code className="font-mono">wedding-media</code> bucket.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCopy('sql', SUPABASE_SETUP_SQL)}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-stone-900 text-[#FAF8F5] text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-stone-800 transition-colors cursor-pointer"
          >
            {copiedKey === 'sql' ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Copied Setup SQL</span>
              </>
            ) : (
              <>
                <Database className="w-4 h-4" aria-hidden="true" />
                <span>Copy Supabase Setup SQL</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSqlPreview((v) => !v)}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{showSqlPreview ? 'Hide SQL' : 'View SQL'}</span>
            {showSqlPreview ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showSqlPreview && (
          <pre className="p-3.5 rounded-xl bg-stone-950 text-stone-200 text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed">
            {SUPABASE_SETUP_SQL}
          </pre>
        )}
      </section>
    </div>
  );
}
