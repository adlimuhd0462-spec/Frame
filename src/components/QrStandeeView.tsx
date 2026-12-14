import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Download,
  Heart,
  Printer,
  ScanLine,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import type { PhotoEvent, ThemePreset } from '../types';

export type StandeeStyleId =
  | 'botanical-arch'
  | 'minimalist-editorial'
  | 'midnight-luxury';

interface QrStandeeViewProps {
  event: PhotoEvent;
  theme: ThemePreset;
  onBackToWall: () => void;
}

interface StandeePalette {
  cardBg: string;
  innerSurfaceBg: string;
  goldPrimary: string;
  goldSoft: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  leafPrimary: string;
  leafSecondary: string;
  blossomFill: string;
  qrBoxBg: string;
  qrBoxBorder: string;
  isDark: boolean;
}

const STANDEE_STYLES: { id: StandeeStyleId; label: string }[] = [
  { id: 'botanical-arch', label: 'Botanical Gold Arch' },
  { id: 'minimalist-editorial', label: 'Minimalist Editorial' },
  { id: 'midnight-luxury', label: 'Midnight Luxury' },
];

export function QrStandeeView({ event, theme, onBackToWall }: QrStandeeViewProps) {
  const qrCanvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const [styleId, setStyleId] = useState<StandeeStyleId>('botanical-arch');
  const [downloaded, setDownloaded] = useState(false);

  const guestWallUrl = `${window.location.origin}/?c=${encodeURIComponent(event.event_slug)}`;
  const palette = getStandeePalette(styleId, theme);
  const monogram = extractCoupleMonogram(event.couple_names);
  const headerBadge = event.event_title?.trim() || 'Walimatulurus';
  const hashtag = buildWeddingHashtag(event.couple_names, event.event_slug);

  const handleDownloadHighResPng = () => {
    const sourceCanvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!sourceCanvas) return;

    // 1500 x 2100 px = exact 5:7 aspect ratio at 300 DPI for A5 / 5x7 tabletop frames
    const W = 1500;
    const H = 2100;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = W;
    exportCanvas.height = H;
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) {
      triggerPngDownload(sourceCanvas.toDataURL('image/png'), `${event.event_slug}-standee.png`);
      return;
    }

    // 1. Cardstock background + soft subtle radial paper glow
    ctx.fillStyle = palette.cardBg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H * 0.42, W * 0.78);
    glow.addColorStop(0, palette.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.48)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Subtle paper grain speckles for boutique cardstock feel
    ctx.fillStyle = palette.isDark ? 'rgba(255,255,255,0.015)' : 'rgba(120,105,85,0.02)';
    for (let i = 0; i < 2400; i++) {
      const gx = ((i * 7919) % W);
      const gy = ((i * 6271) % H);
      ctx.fillRect(gx, gy, 2, 2);
    }

    // 2. Double champagne-gold hairline borders
    ctx.strokeStyle = palette.goldPrimary;
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(66, 66, W - 132, H - 132);

    // 3. Botanical corner flourishes on Canvas
    if (styleId === 'botanical-arch') {
      drawCanvasBotanicalCorner(ctx, 48, 48, 1, 1, palette);
      drawCanvasBotanicalCorner(ctx, W - 48, 48, -1, 1, palette);
      drawCanvasBotanicalCorner(ctx, 48, H - 48, 1, -1, palette);
      drawCanvasBotanicalCorner(ctx, W - 48, H - 48, -1, -1, palette);
    } else if (styleId === 'midnight-luxury') {
      drawCanvasCornerSprig(ctx, 58, 58, 1, 1, palette.goldSoft, palette.goldPrimary);
      drawCanvasCornerSprig(ctx, W - 58, 58, -1, 1, palette.goldSoft, palette.goldPrimary);
      drawCanvasCornerSprig(ctx, 58, H - 58, 1, -1, palette.goldSoft, palette.goldPrimary);
      drawCanvasCornerSprig(ctx, W - 58, H - 58, -1, -1, palette.goldSoft, palette.goldPrimary);
    } else {
      // Minimalist Editorial corner filigree ticks
      drawCanvasCornerTicks(ctx, W, H, palette.goldPrimary);
    }

    // 4. Couple monogram medallion at top
    const crestY = 188;
    ctx.save();
    ctx.strokeStyle = palette.goldPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, crestY, 54, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(W / 2, crestY, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.inkPrimary;
    ctx.font = 'italic 500 38px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(monogram, W / 2, crestY + 2);
    ctx.restore();

    // 5. Decorative script/serif header badge ("Walimatulurus" or Event Title)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.goldPrimary;
    ctx.font = 'italic 500 42px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(headerBadge, W / 2, 314);

    // Hairline flourishes flanking header
    const badgeWidth = Math.min(460, ctx.measureText(headerBadge).width);
    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - badgeWidth / 2 - 90, 302);
    ctx.lineTo(W / 2 - badgeWidth / 2 - 26, 302);
    ctx.moveTo(W / 2 + badgeWidth / 2 + 26, 302);
    ctx.lineTo(W / 2 + badgeWidth / 2 + 90, 302);
    ctx.stroke();

    // 6. Couple Names
    ctx.fillStyle = palette.inkPrimary;
    ctx.font = '500 108px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(event.couple_names, W / 2, 438);

    // 7. Wedding Date
    if (event.wedding_date) {
      ctx.fillStyle = palette.inkSecondary;
      ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(event.wedding_date.toUpperCase(), W / 2, 502);
    }

    // 8. Ornate QR Frame (Arch for Botanical & Midnight, Double-Bordered Frame for Minimalist)
    const frameW = 640;
    const frameH = 740;
    const frameX = (W - frameW) / 2;
    const frameY = 568;
    const isArch = styleId !== 'minimalist-editorial';

    ctx.save();
    drawRoundedOrArchPath(ctx, frameX, frameY, frameW, frameH, isArch ? frameW / 2 : 34, 34);
    ctx.fillStyle = palette.innerSurfaceBg;
    ctx.fill();
    ctx.strokeStyle = palette.goldPrimary;
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedOrArchPath(
      ctx,
      frameX + 14,
      frameY + 14,
      frameW - 28,
      frameH - 28,
      isArch ? (frameW - 28) / 2 : 24,
      24
    );
    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // High-contrast crisp white QR mat inside frame
    const qrMatSize = 472;
    const qrMatX = (W - qrMatSize) / 2;
    const qrMatY = frameY + (isArch ? 132 : 96);

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, qrMatX, qrMatY, qrMatSize, qrMatSize, 22);
    ctx.fill();

    if (!palette.isDark) {
      ctx.strokeStyle = '#EAE4DA';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const qrPadding = 26;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sourceCanvas,
      qrMatX + qrPadding,
      qrMatY + qrPadding,
      qrMatSize - qrPadding * 2,
      qrMatSize - qrPadding * 2
    );
    ctx.imageSmoothingEnabled = true;

    // Small camera + heart emblem centered neatly below the QR mat
    const badgeY = qrMatY + qrMatSize + 52;
    ctx.fillStyle = palette.goldPrimary;
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SCAN  ·  CAPTURE  ·  CELEBRATE', W / 2, badgeY);

    // 9. Call-to-action heading
    ctx.fillStyle = palette.inkPrimary;
    ctx.font = '500 58px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Snap, Share & Celebrate With Us', W / 2, 1430);

    ctx.fillStyle = palette.inkSecondary;
    ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Share your candid photos & 15s wedding clips', W / 2, 1486);

    // 10. Clean 3-step horizontal guide
    const stepY = 1620;
    const stepLabels = ['1. Scan QR', '2. Snap Photo / 15s Video', '3. Share With Us'];
    const stepXs = [W * 0.23, W * 0.5, W * 0.78];

    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(220, stepY - 56);
    ctx.lineTo(W - 220, stepY - 56);
    ctx.stroke();

    ctx.fillStyle = palette.inkPrimary;
    ctx.font = '500 25px "Plus Jakarta Sans", sans-serif';
    stepLabels.forEach((label, idx) => {
      ctx.fillText(label, stepXs[idx], stepY + 26);
    });

    // Small gold separator dots between step guides
    ctx.fillStyle = palette.goldPrimary;
    [W * 0.345, W * 0.645].forEach((dotX) => {
      ctx.beginPath();
      ctx.arc(dotX, stepY + 18, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // 11. Subtle wedding hashtag footer (no raw URL)
    ctx.fillStyle = palette.goldPrimary;
    ctx.font = 'italic 500 40px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(hashtag, W / 2, 1848);

    ctx.fillStyle = palette.inkMuted;
    ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('LIVE WEDDING GALLERY', W / 2, 1900);

    const pngDataUrl = exportCanvas.toDataURL('image/png');
    triggerPngDownload(pngDataUrl, `${event.event_slug}-${styleId}-standee.png`);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div className="px-4 sm:px-5 py-5 pb-10 min-h-screen flex flex-col print:p-0 print:min-h-0">
      {/* Top Bar (Hidden on Print) */}
      <div className="no-print flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBackToWall}
          className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Wall</span>
        </button>

        <span className="text-xs text-stone-500">A5 / 5×7 Table Standee</span>
      </div>

      {/* Standee Style Switcher (Hidden on Print) */}
      <div className="no-print mb-5">
        <p className="text-[11px] font-medium text-stone-500 mb-2">Standee Style</p>
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-200/70"
          role="tablist"
          aria-label="Standee Style"
        >
          {STANDEE_STYLES.map((option) => {
            const active = styleId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStyleId(option.id)}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors text-center leading-tight cursor-pointer ${
                  active
                    ? 'bg-[#FAF8F5] text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Luxury Boutique 5:7 Wedding Table Card (Locked 380px × 532px) */}
      <div
        style={{
          backgroundColor: palette.cardBg,
          color: palette.inkPrimary,
          backgroundImage: palette.isDark
            ? 'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.045) 0%, rgba(0,0,0,0) 70%)'
            : 'radial-gradient(circle at 50% 40%, rgba(255,255,255,0.65) 0%, rgba(235,227,213,0.22) 100%)',
        }}
        className="print-only-card relative w-[380px] h-[532px] max-w-full mx-auto aspect-[5/7] rounded-2xl overflow-hidden shadow-[0_18px_50px_rgba(28,25,23,0.12)] select-none shrink-0"
      >
        {/* Subtle fine cardstock paper grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              'radial-gradient(#44403c 0.55px, transparent 0.55px), radial-gradient(#44403c 0.55px, transparent 0.55px)',
            backgroundSize: '14px 14px',
            backgroundPosition: '0 0, 7px 7px',
          }}
        />

        {/* Outer & Inner Double Champagne-Gold Hairline Borders */}
        <div
          aria-hidden="true"
          style={{ borderColor: palette.goldPrimary }}
          className="pointer-events-none absolute inset-3 border rounded-[6px]"
        />
        <div
          aria-hidden="true"
          style={{ borderColor: palette.goldSoft }}
          className="pointer-events-none absolute inset-[17px] border rounded-[4px]"
        />

        {/* Corner Botanicals / Editorial Filigree */}
        {styleId === 'botanical-arch' && (
          <>
            <BotanicalCorner position="top-left" palette={palette} />
            <BotanicalCorner position="top-right" palette={palette} />
            <BotanicalCorner position="bottom-left" palette={palette} />
            <BotanicalCorner position="bottom-right" palette={palette} />
          </>
        )}

        {styleId === 'midnight-luxury' && (
          <>
            <GoldFoilCorner position="top-left" palette={palette} />
            <GoldFoilCorner position="top-right" palette={palette} />
            <GoldFoilCorner position="bottom-left" palette={palette} />
            <GoldFoilCorner position="bottom-right" palette={palette} />
          </>
        )}

        {styleId === 'minimalist-editorial' && (
          <MinimalCornerTicks goldColor={palette.goldPrimary} />
        )}

        {/* Card Content */}
        <div className="relative z-10 h-full flex flex-col items-center justify-between px-6 py-5 text-center">
          {/* Top Monogram, Event Header & Couple Names */}
          <div className="w-full flex flex-col items-center">
            {/* Couple Monogram Seal */}
            <div
              style={{ borderColor: palette.goldPrimary }}
              className="w-9 h-9 rounded-full border flex items-center justify-center mb-1.5 relative"
            >
              <div
                style={{ borderColor: palette.goldSoft }}
                className="w-7 h-7 rounded-full border flex items-center justify-center"
              >
                <span
                  style={{ color: palette.inkPrimary }}
                  className="font-editorial italic text-xs font-medium tracking-wide"
                >
                  {monogram}
                </span>
              </div>
            </div>

            {/* Decorative Script/Serif Header Badge */}
            <div className="flex items-center justify-center gap-2 max-w-full">
              <span
                style={{ backgroundColor: palette.goldSoft }}
                className="h-px w-5 shrink-0"
                aria-hidden="true"
              />
              <span
                style={{ color: palette.goldPrimary }}
                className="font-editorial italic text-base font-medium tracking-wide truncate"
              >
                {headerBadge}
              </span>
              <span
                style={{ backgroundColor: palette.goldSoft }}
                className="h-px w-5 shrink-0"
                aria-hidden="true"
              />
            </div>

            {/* Couple Names */}
            <h1
              style={{ color: palette.inkPrimary }}
              className="font-editorial text-[1.9rem] leading-[1.04] font-medium tracking-tight mt-0.5 text-balance"
            >
              {event.couple_names}
            </h1>

            {/* Wedding Date */}
            {event.wedding_date && (
              <p
                style={{ color: palette.inkSecondary }}
                className="mt-1 text-[9px] uppercase tracking-[0.22em] font-medium"
              >
                {event.wedding_date}
              </p>
            )}
          </div>

          {/* Center Ornate Champagne-Gold Arch / Double-Bordered QR Frame */}
          <div className="flex flex-col items-center">
            <div
              style={{
                backgroundColor: palette.innerSurfaceBg,
                borderColor: palette.goldPrimary,
              }}
              className={`p-1.5 border transition-all ${
                styleId === 'minimalist-editorial'
                  ? 'rounded-2xl'
                  : 'rounded-t-[999px] rounded-b-2xl pt-4'
              }`}
            >
              <div
                style={{ borderColor: palette.goldSoft }}
                className={`p-2.5 border flex flex-col items-center ${
                  styleId === 'minimalist-editorial'
                    ? 'rounded-xl'
                    : 'rounded-t-[999px] rounded-b-xl pt-3.5'
                }`}
              >
                <div
                  ref={qrCanvasWrapperRef}
                  style={{
                    backgroundColor: palette.qrBoxBg,
                    borderColor: palette.qrBoxBorder,
                  }}
                  className="p-3 rounded-xl border shadow-xs flex items-center justify-center"
                >
                  <QRCodeCanvas
                    value={guestWallUrl}
                    size={165}
                    level="H"
                    includeMargin={false}
                    bgColor="#FFFFFF"
                    fgColor="#1C1917"
                    style={{
                      width: '165px',
                      height: '165px',
                      maxWidth: '165px',
                      maxHeight: '165px',
                    }}
                    className="w-[165px] h-[165px] max-w-[165px] max-h-[165px] mx-auto block"
                  />
                </div>

                {/* Tiny Camera + Heart Emblem Centered Below QR */}
                <div className="mt-2 flex items-center gap-1.5">
                  <Camera
                    className="w-3 h-3"
                    style={{ color: palette.goldPrimary }}
                    aria-hidden="true"
                  />
                  <span
                    style={{ color: palette.goldSoft }}
                    className="text-[10px]"
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <Heart
                    className="w-3 h-3"
                    style={{ color: palette.goldPrimary }}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Editorial Prompt, 3-Step Guide & Wedding Hashtag */}
          <div className="w-full flex flex-col items-center">
            <h2
              style={{ color: palette.inkPrimary }}
              className="font-editorial text-[1.22rem] leading-tight font-medium text-balance"
            >
              Snap, Share &amp; Celebrate With Us
            </h2>

            {/* Clean 3-Icon Step Guide */}
            <div
              style={{
                borderColor: palette.goldSoft,
                color: palette.inkSecondary,
              }}
              className="mt-2 pt-2 border-t w-full flex items-center justify-center gap-1.5 text-[9.5px] font-medium"
            >
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <ScanLine
                  className="w-2.5 h-2.5 shrink-0"
                  style={{ color: palette.goldPrimary }}
                  aria-hidden="true"
                />
                <span>1. Scan QR</span>
              </span>
              <span style={{ color: palette.goldPrimary }} aria-hidden="true">
                •
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Camera
                  className="w-2.5 h-2.5 shrink-0"
                  style={{ color: palette.goldPrimary }}
                  aria-hidden="true"
                />
                <span>2. Snap Photo / 15s Video</span>
              </span>
              <span style={{ color: palette.goldPrimary }} aria-hidden="true">
                •
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Heart
                  className="w-2.5 h-2.5 shrink-0"
                  style={{ color: palette.goldPrimary }}
                  aria-hidden="true"
                />
                <span>3. Share With Us</span>
              </span>
            </div>

            {/* Subtle Hashtag Footer */}
            <p
              style={{ color: palette.goldPrimary }}
              className="mt-1.5 font-editorial italic text-sm font-medium tracking-wide"
            >
              {hashtag}
            </p>
          </div>
        </div>
      </div>

      {/* Print & Download Actions (Hidden on Print) */}
      <div className="no-print mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleDownloadHighResPng}
          style={{ backgroundColor: theme.accentHex, color: theme.textOnAccent }}
          className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
        >
          {downloaded ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">High-Res Saved</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">Download High-Res PNG</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-medium bg-white border border-stone-300 text-stone-800 hover:bg-stone-50 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Print Card</span>
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Palette & Typography Helpers                                               */
/* -------------------------------------------------------------------------- */

function getStandeePalette(styleId: StandeeStyleId, theme: ThemePreset): StandeePalette {
  const leafByTheme: Record<string, { primary: string; secondary: string }> = {
    sage: { primary: '#5B6D52', secondary: '#849679' },
    espresso: { primary: '#5A4A3E', secondary: '#8D7B6D' },
    champagne: { primary: '#7E6B4B', secondary: '#A99672' },
    slate: { primary: '#4F6072', secondary: '#7B8C9E' },
  };

  const midnightBgByTheme: Record<string, string> = {
    sage: '#131F19',
    espresso: '#1B1512',
    champagne: '#1C1812',
    slate: '#131A22',
  };

  const leafColors = leafByTheme[theme.id] || leafByTheme.sage;

  if (styleId === 'midnight-luxury') {
    return {
      cardBg: midnightBgByTheme[theme.id] || '#131F19',
      innerSurfaceBg: 'rgba(255, 255, 255, 0.03)',
      goldPrimary: '#D5B574',
      goldSoft: 'rgba(213, 181, 116, 0.42)',
      inkPrimary: '#FAF5EB',
      inkSecondary: '#D6CEC0',
      inkMuted: '#9E9587',
      leafPrimary: '#B89858',
      leafSecondary: '#7E683B',
      blossomFill: '#EAD7B0',
      qrBoxBg: '#FFFFFF',
      qrBoxBorder: '#D5B574',
      isDark: true,
    };
  }

  if (styleId === 'minimalist-editorial') {
    return {
      cardBg: '#FBF8F3',
      innerSurfaceBg: '#FFFFFF',
      goldPrimary: '#B89556',
      goldSoft: 'rgba(184, 149, 86, 0.4)',
      inkPrimary: '#1C1917',
      inkSecondary: '#57534E',
      inkMuted: '#8C8479',
      leafPrimary: leafColors.primary,
      leafSecondary: leafColors.secondary,
      blossomFill: theme.softBgHex,
      qrBoxBg: '#FFFFFF',
      qrBoxBorder: '#EAE3D6',
      isDark: false,
    };
  }

  // Default: botanical-arch
  return {
    cardBg: '#FCF9F2',
    innerSurfaceBg: 'rgba(255, 255, 255, 0.72)',
    goldPrimary: '#B89452',
    goldSoft: 'rgba(184, 148, 82, 0.44)',
    inkPrimary: '#1F1C18',
    inkSecondary: '#57524A',
    inkMuted: '#8C8478',
    leafPrimary: leafColors.primary,
    leafSecondary: leafColors.secondary,
    blossomFill: '#F5EFE4',
    qrBoxBg: '#FFFFFF',
    qrBoxBorder: '#EAE3D5',
    isDark: false,
  };
}

function extractCoupleMonogram(coupleNames: string): string {
  const cleaned = coupleNames.trim();
  if (!cleaned) return 'V & F';
  const parts = cleaned.split(/\s*(?:&|\+|\band\b)\s*/i).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].charAt(0).toUpperCase();
    const second = parts[1].charAt(0).toUpperCase();
    return `${first} & ${second}`;
  }
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0].charAt(0).toUpperCase()} & ${words[1].charAt(0).toUpperCase()}`;
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function buildWeddingHashtag(coupleNames: string, slug: string): string {
  const parts = coupleNames
    .trim()
    .split(/\s*(?:&|\+|\band\b)\s*/i)
    .map((p) => p.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (parts.length >= 2) {
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    return `#${cap(parts[0])}And${cap(parts[1])}`;
  }

  const fromSlug = slug
    .split('-')
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');

  return fromSlug ? `#${fromSlug}` : '#WeddingMemories';
}

/* -------------------------------------------------------------------------- */
/* Boutique Inline SVG Botanicals & Corner Ornaments                          */
/* -------------------------------------------------------------------------- */

function BotanicalCorner({
  position,
  palette,
}: {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  palette: StandeePalette;
}) {
  const posClass = {
    'top-left': 'top-3 left-3',
    'top-right': 'top-3 right-3 scale-x-[-1]',
    'bottom-left': 'bottom-3 left-3 scale-y-[-1]',
    'bottom-right': 'bottom-3 right-3 scale-x-[-1] scale-y-[-1]',
  }[position];

  return (
    <svg
      viewBox="0 0 140 140"
      aria-hidden="true"
      className={`pointer-events-none absolute w-20 h-20 opacity-90 ${posClass}`}
    >
      {/* Delicate gold stem */}
      <path
        d="M8 108 C 22 72, 48 40, 108 14"
        fill="none"
        stroke={palette.goldPrimary}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M14 78 C 24 54, 42 32, 74 14"
        fill="none"
        stroke={palette.goldSoft}
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Eucalyptus & olive watercolor-style leaves */}
      <path
        d="M24 88 C 12 72, 16 54, 30 58 C 34 70, 32 82, 24 88 Z"
        fill={palette.leafPrimary}
        opacity="0.82"
      />
      <path
        d="M36 74 C 48 64, 58 72, 48 84 C 40 84, 34 80, 36 74 Z"
        fill={palette.leafSecondary}
        opacity="0.78"
      />
      <path
        d="M46 56 C 34 40, 42 26, 56 34 C 58 46, 54 54, 46 56 Z"
        fill={palette.leafPrimary}
        opacity="0.85"
      />
      <path
        d="M64 42 C 78 34, 86 44, 74 54 C 66 54, 60 48, 64 42 Z"
        fill={palette.leafSecondary}
        opacity="0.75"
      />
      <path
        d="M82 26 C 74 14, 88 8, 98 18 C 94 28, 88 30, 82 26 Z"
        fill={palette.leafPrimary}
        opacity="0.8"
      />

      {/* Small ivory/cream floral blossoms */}
      <g transform="translate(22, 34)">
        <circle cx="0" cy="-6" r="5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.7" />
        <circle cx="6" cy="0" r="5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.7" />
        <circle cx="0" cy="6" r="5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.7" />
        <circle cx="-6" cy="0" r="5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.7" />
        <circle cx="0" cy="0" r="2.6" fill={palette.goldPrimary} />
      </g>

      <g transform="translate(66, 18)">
        <circle cx="0" cy="-4" r="3.5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.6" />
        <circle cx="4" cy="0" r="3.5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.6" />
        <circle cx="0" cy="4" r="3.5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.6" />
        <circle cx="-4" cy="0" r="3.5" fill={palette.blossomFill} stroke={palette.goldSoft} strokeWidth="0.6" />
        <circle cx="0" cy="0" r="1.8" fill={palette.goldPrimary} />
      </g>
    </svg>
  );
}

function GoldFoilCorner({
  position,
  palette,
}: {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  palette: StandeePalette;
}) {
  const posClass = {
    'top-left': 'top-4 left-4',
    'top-right': 'top-4 right-4 scale-x-[-1]',
    'bottom-left': 'bottom-4 left-4 scale-y-[-1]',
    'bottom-right': 'bottom-4 right-4 scale-x-[-1] scale-y-[-1]',
  }[position];

  return (
    <svg
      viewBox="0 0 110 110"
      aria-hidden="true"
      className={`pointer-events-none absolute w-20 h-20 opacity-85 ${posClass}`}
    >
      <path
        d="M6 86 C 14 48, 42 18, 88 8"
        fill="none"
        stroke={palette.goldPrimary}
        strokeWidth="1.1"
      />
      <path
        d="M16 58 C 10 44, 18 34, 28 42 C 28 52, 22 58, 16 58 Z"
        fill="none"
        stroke={palette.goldPrimary}
        strokeWidth="1"
      />
      <path
        d="M36 36 C 28 24, 38 14, 48 22 C 48 32, 42 36, 36 36 Z"
        fill="none"
        stroke={palette.goldPrimary}
        strokeWidth="1"
      />
      <circle cx="62" cy="18" r="2.2" fill={palette.goldPrimary} />
      <circle cx="18" cy="68" r="2.2" fill={palette.goldPrimary} />
    </svg>
  );
}

function MinimalCornerTicks({ goldColor }: { goldColor: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        style={{ borderColor: goldColor }}
        className="pointer-events-none absolute top-5 left-5 w-4 h-4 border-t-[1.5px] border-l-[1.5px]"
      />
      <span
        aria-hidden="true"
        style={{ borderColor: goldColor }}
        className="pointer-events-none absolute top-5 right-5 w-4 h-4 border-t-[1.5px] border-r-[1.5px]"
      />
      <span
        aria-hidden="true"
        style={{ borderColor: goldColor }}
        className="pointer-events-none absolute bottom-5 left-5 w-4 h-4 border-b-[1.5px] border-l-[1.5px]"
      />
      <span
        aria-hidden="true"
        style={{ borderColor: goldColor }}
        className="pointer-events-none absolute bottom-5 right-5 w-4 h-4 border-b-[1.5px] border-r-[1.5px]"
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* High-Res Canvas Drawing Helpers                                            */
/* -------------------------------------------------------------------------- */

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawRoundedOrArchPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topRadius: number,
  bottomRadius: number
) {
  const tr = Math.min(topRadius, w / 2);
  const br = Math.min(bottomRadius, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + tr, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + br, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - br);
  ctx.lineTo(x, y + tr);
  ctx.quadraticCurveTo(x, y, x + tr, y);
  ctx.closePath();
}

function drawCanvasBotanicalCorner(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  scaleX: number,
  scaleY: number,
  palette: StandeePalette
) {
  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scaleX * 2.15, scaleY * 2.15);

  // Gold stem
  ctx.strokeStyle = palette.goldPrimary;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(10, 114);
  ctx.bezierCurveTo(26, 74, 52, 42, 112, 16);
  ctx.stroke();

  // Leaves
  const drawLeaf = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rot: number,
    color: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.84;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawLeaf(24, 74, 8, 16, -0.45, palette.leafPrimary);
  drawLeaf(44, 78, 7, 13, 0.75, palette.leafSecondary);
  drawLeaf(48, 46, 8, 15, -0.55, palette.leafPrimary);
  drawLeaf(70, 48, 7, 13, 0.7, palette.leafSecondary);
  drawLeaf(88, 22, 6.5, 13, -0.85, palette.leafPrimary);

  // Small ivory blossom
  const drawBlossom = (bx: number, by: number, size: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = palette.blossomFill;
    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 0.8;
    [
      [0, -size],
      [size, 0],
      [0, size],
      [-size, 0],
    ].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, size * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.fillStyle = palette.goldPrimary;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBlossom(24, 34, 6.5);
  drawBlossom(68, 18, 4.5);
  ctx.restore();
}

function drawCanvasCornerSprig(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  scaleX: number,
  scaleY: number,
  softGold: string,
  primaryGold: string
) {
  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scaleX * 2.1, scaleY * 2.1);

  ctx.strokeStyle = primaryGold;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(8, 88);
  ctx.bezierCurveTo(18, 50, 44, 20, 88, 10);
  ctx.stroke();

  ctx.strokeStyle = softGold;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(24, 50, 5, 12, -0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(44, 28, 5, 11, -0.7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = primaryGold;
  ctx.beginPath();
  ctx.arc(64, 18, 2.6, 0, Math.PI * 2);
  ctx.arc(20, 68, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCanvasCornerTicks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  goldColor: string
) {
  const m = 84;
  const len = 34;
  ctx.strokeStyle = goldColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(m, m + len);
  ctx.lineTo(m, m);
  ctx.lineTo(m + len, m);
  // Top-right
  ctx.moveTo(w - m - len, m);
  ctx.lineTo(w - m, m);
  ctx.lineTo(w - m, m + len);
  // Bottom-left
  ctx.moveTo(m, h - m - len);
  ctx.lineTo(m, h - m);
  ctx.lineTo(m + len, h - m);
  // Bottom-right
  ctx.moveTo(w - m - len, h - m);
  ctx.lineTo(w - m, h - m);
  ctx.lineTo(w - m, h - m - len);
  ctx.stroke();
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
