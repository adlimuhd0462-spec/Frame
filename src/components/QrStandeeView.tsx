import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Heart,
  Printer,
  Smartphone,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import type { PhotoEvent, ThemePreset } from '../types';

export type BoardPrintSize = 'a5' | 'a3';
export type HeadlineLanguage = 'en' | 'bm';

interface QrStandeeViewProps {
  event: PhotoEvent;
  theme: ThemePreset;
  onBackToWall: () => void;
}

interface EditorialSizeSpec {
  id: BoardPrintSize;
  widthMm: number;
  heightMm: number;
  padTopCqw: number;
  padBottomCqw: number;
  padSideCqw: number;
  kickerCqw: number;
  heroScriptCqw: number;
  qrWidthCqw: number;
  quietZoneCqw: number;
  instrHeadingCqw: number;
  instrBodyCqw: number;
  iconSizeCqw: number;
  benefitTextCqw: number;
  coupleNameCqw: number;
  dateTextCqw: number;
  botanicalSizeCqw: number;
  botanicalInsetCqw: number;
  pngWidth: number;
  pngHeight: number;
}

const EDITORIAL_SPECS: Record<BoardPrintSize, EditorialSizeSpec> = {
  // A5 (148 × 210 mm): Compact table-top editorial composition, generous QR & crisp close-up legibility
  a5: {
    id: 'a5',
    widthMm: 148,
    heightMm: 210,
    padTopCqw: 8.0,
    padBottomCqw: 8.5,
    padSideCqw: 8.0,
    kickerCqw: 2.9,
    heroScriptCqw: 11.2,
    qrWidthCqw: 31.0, // ~46mm on 148mm A5
    quietZoneCqw: 2.8, // ~4.1mm crisp white quiet zone
    instrHeadingCqw: 3.7,
    instrBodyCqw: 3.1,
    iconSizeCqw: 3.7,
    benefitTextCqw: 2.15,
    coupleNameCqw: 4.3,
    dateTextCqw: 2.85,
    botanicalSizeCqw: 21.0,
    botanicalInsetCqw: 3.6,
    pngWidth: 1748, // 148mm @ 300 DPI
    pngHeight: 2480, // 210mm @ 300 DPI
  },
  // A3 (297 × 420 mm): Spacious entrance easel composition, poised editorial proportions
  a3: {
    id: 'a3',
    widthMm: 297,
    heightMm: 420,
    padTopCqw: 9.5,
    padBottomCqw: 9.5,
    padSideCqw: 10.0,
    kickerCqw: 2.65,
    heroScriptCqw: 10.4,
    qrWidthCqw: 27.6, // ~82mm on 297mm A3
    quietZoneCqw: 2.6, // ~7.7mm crisp white quiet zone
    instrHeadingCqw: 3.35,
    instrBodyCqw: 2.75,
    iconSizeCqw: 3.3,
    benefitTextCqw: 1.95,
    coupleNameCqw: 4.0,
    dateTextCqw: 2.65,
    botanicalSizeCqw: 22.0,
    botanicalInsetCqw: 4.2,
    pngWidth: 2480, // 297×420mm portrait ratio
    pngHeight: 3508,
  },
};

const SUPPORTING_MALAY_TEXT =
  'Imbas kod QR untuk berkongsi gambar dan video (15 saat) sepanjang majlis.';

export function QrStandeeView({ event, theme, onBackToWall }: QrStandeeViewProps) {
  const qrCanvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const [printSize, setPrintSize] = useState<BoardPrintSize>('a5');
  const [headlineLang, setHeadlineLang] = useState<HeadlineLanguage>('en');
  const [downloaded, setDownloaded] = useState(false);

  // Preserve exact guest wall URL without modification
  const guestWallUrl = `${window.location.origin}/?c=${encodeURIComponent(event.event_slug)}`;
  const numericDate = formatNumericWeddingDate(event.wedding_date);
  const topKicker = headlineLang === 'en' ? 'CAPTURE' : 'ABADIKAN';
  const topScript = headlineLang === 'en' ? 'Every Moment' : 'Setiap Kenangan';
  const spec = EDITORIAL_SPECS[printSize];

  const handleDownloadHighResPng = async () => {
    const sourceCanvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!sourceCanvas) return;

    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if FontFaceSet check fails
    }

    const W = spec.pngWidth;
    const H = spec.pngHeight;
    const u = W / 100; // 1u === 1cqw for 1:1 parity with live preview

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = W;
    exportCanvas.height = H;
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) {
      triggerPngDownload(sourceCanvas.toDataURL('image/png'), `${event.event_slug}-${printSize}.png`);
      return;
    }

    // 1. Warm Ivory Archival Paper Background (#FAF7F2)
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, W, H);

    // Subtle matte cotton paper grain
    ctx.fillStyle = 'rgba(87, 83, 78, 0.012)';
    for (let i = 0; i < 3000; i++) {
      const gx = (i * 7919) % W;
      const gy = (i * 6271) % H;
      ctx.fillRect(gx, gy, 0.12 * u, 0.12 * u);
    }

    // Subtle botanical illustration anchored cleanly inside bottom-left corner
    drawCanvasContainedBotanical(
      ctx,
      spec.botanicalInsetCqw * u,
      H - spec.botanicalInsetCqw * u - spec.botanicalSizeCqw * u,
      spec.botanicalSizeCqw * u,
      theme.accentHex
    );

    // Compute balanced 5-section vertical distribution matching HTML preview
    const topY = spec.padTopCqw * u;
    const bottomY = H - spec.padBottomCqw * u;
    const innerH = bottomY - topY;

    const qrPx = Math.round(spec.qrWidthCqw * u);
    const quietPadPx = Math.round(spec.quietZoneCqw * u);
    const matPx = qrPx + quietPadPx * 2;

    const headerH = (spec.kickerCqw + 1.2 + spec.heroScriptCqw) * u;
    const qrInstrH = matPx + (5.0 + spec.instrHeadingCqw + 1.8 + spec.instrBodyCqw * 2.95) * u;
    const benefitsH = (4.8 + spec.iconSizeCqw + 1.3 + spec.benefitTextCqw * 2.65) * u;
    const footerH = (spec.coupleNameCqw + (numericDate ? 1.4 + spec.dateTextCqw : 0)) * u;
    const sectionGap = Math.max(4 * u, (innerH - headerH - qrInstrH - benefitsH - footerH) / 3);

    // Section 1: Header (CAPTURE + moderate Every Moment script)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#5C564F';
    ctx.font = `500 ${Math.round(spec.kickerCqw * u)}px "Cormorant Garamond", Georgia, serif`;
    drawSpacedText(ctx, topKicker, W / 2, topY + spec.kickerCqw * u, 0.88 * u);

    ctx.fillStyle = '#2B2927';
    ctx.font = `400 ${Math.round(spec.heroScriptCqw * u)}px "Great Vibes", "Cormorant Garamond", cursive`;
    ctx.fillText(topScript, W / 2, topY + (spec.kickerCqw + 1.2 + spec.heroScriptCqw * 0.88) * u);

    // Section 2: Clean Square Focal QR Code with White Quiet Zone (no rounded box, no shadow)
    const matX = (W - matPx) / 2;
    const matY = topY + headerH + sectionGap;
    const qrX = matX + quietPadPx;
    const qrY = matY + quietPadPx;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(matX, matY, matPx, matPx);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas, qrX, qrY, qrPx, qrPx);
    ctx.imageSmoothingEnabled = true;

    // Subtle centered heart emblem inside QR (level="H" safe)
    const emblemR = qrPx * 0.088;
    const emblemCx = W / 2;
    const emblemCy = qrY + qrPx / 2;

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemR, 0, Math.PI * 2);
    ctx.fill();
    drawCanvasTinyHeart(ctx, emblemCx, emblemCy + emblemR * 0.08, emblemR * 0.52, '#8F6B6C');
    ctx.restore();

    // Section 3: Instructions (Clean serif heading + readable Malay description)
    const instrY = matY + matPx + (5.0 + spec.instrHeadingCqw * 0.85) * u;

    ctx.fillStyle = '#2B2927';
    ctx.font = `600 ${Math.round(spec.instrHeadingCqw * u)}px "Cormorant Garamond", Georgia, serif`;
    drawSpacedText(ctx, 'SCAN TO SHARE YOUR PHOTOS', W / 2, instrY, 0.45 * u);

    ctx.fillStyle = '#57524C';
    ctx.font = `400 ${Math.round(spec.instrBodyCqw * u)}px "Plus Jakarta Sans", sans-serif`;
    drawWrappedCenteredText(
      ctx,
      SUPPORTING_MALAY_TEXT,
      W / 2,
      instrY + (1.8 + spec.instrBodyCqw) * u,
      68 * u,
      spec.instrBodyCqw * 1.48 * u
    );

    // Section 4: Three Compact Secondary Benefits with Delicate Line Icons
    const dividerY = topY + headerH + sectionGap + qrInstrH + sectionGap;
    ctx.strokeStyle = '#D7CFC3';
    ctx.lineWidth = Math.max(1, 0.14 * u);
    ctx.beginPath();
    ctx.moveTo(W / 2 - 7 * u, dividerY);
    ctx.lineTo(W / 2 + 7 * u, dividerY);
    ctx.stroke();

    const iconsY = dividerY + (4.8 + spec.iconSizeCqw * 0.5) * u;
    const colXs = [W * 0.25, W * 0.5, W * 0.75];
    const iconStroke = '#6B655E';
    const iconLineWidth = Math.max(1.6, 0.18 * u);
    const iconUnit = spec.iconSizeCqw * u * 0.5;

    drawCanvasPhoneIcon(ctx, colXs[0], iconsY, iconUnit, iconStroke, iconLineWidth);
    drawCanvasClockIcon(ctx, colXs[1], iconsY, iconUnit * 0.94, iconStroke, iconLineWidth);
    drawCanvasOutlineHeartIcon(ctx, colXs[2], iconsY, iconUnit * 0.94, iconStroke, iconLineWidth);

    ctx.fillStyle = '#57524C';
    ctx.font = `500 ${Math.round(spec.benefitTextCqw * u)}px "Plus Jakarta Sans", sans-serif`;
    const benefitLines = [
      ['TIADA APP', 'DIPERLUKAN'],
      ['KURANG DARI', '1 MINIT'],
      ['TERIMA KASIH', 'HADIR'],
    ];
    benefitLines.forEach((lines, idx) => {
      drawSpacedText(
        ctx,
        lines[0],
        colXs[idx],
        iconsY + (spec.iconSizeCqw * 0.5 + 1.3 + spec.benefitTextCqw) * u,
        0.12 * u
      );
      drawSpacedText(
        ctx,
        lines[1],
        colXs[idx],
        iconsY + (spec.iconSizeCqw * 0.5 + 1.3 + spec.benefitTextCqw * 2.35) * u,
        0.12 * u
      );
    });

    // Section 5: Footer (Couple Names & Subtle Date)
    const dateY = bottomY;
    const namesY = numericDate ? dateY - (1.4 + spec.dateTextCqw) * u : dateY;

    ctx.fillStyle = '#2B2927';
    ctx.font = `500 ${Math.round(spec.coupleNameCqw * u)}px "Cormorant Garamond", Georgia, serif`;
    drawSpacedText(ctx, event.couple_names.toUpperCase(), W / 2, namesY, 0.85 * u);

    if (numericDate) {
      ctx.fillStyle = '#756E66';
      ctx.font = `400 ${Math.round(spec.dateTextCqw * u)}px "Cormorant Garamond", Georgia, serif`;
      drawSpacedText(ctx, numericDate, W / 2, dateY, 0.65 * u);
    }

    const pngDataUrl = exportCanvas.toDataURL('image/png');
    triggerPngDownload(pngDataUrl, `${event.event_slug}-${printSize}-welcome-board.png`);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div className="px-4 sm:px-5 py-5 pb-10 min-h-screen flex flex-col print:p-0 print:min-h-0">
      {/* Dynamic @page size matching A5 (148×210 mm) or A3 (297×420 mm) */}
      <style media="print">{`
        @page {
          size: ${printSize === 'a3' ? 'A3' : 'A5'} portrait;
          margin: 0;
        }
      `}</style>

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

        <span className="text-xs text-stone-500 tabular-nums">
          {spec.widthMm} × {spec.heightMm} mm Portrait
        </span>
      </div>

      {/* Size & Headline Language Controls (Hidden on Print) */}
      <div className="no-print mb-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-stone-500">Paper Size</span>
          <button
            type="button"
            onClick={() => setHeadlineLang((prev) => (prev === 'en' ? 'bm' : 'en'))}
            className="text-[11px] font-medium text-stone-600 hover:text-stone-900 underline underline-offset-4 cursor-pointer"
          >
            {headlineLang === 'en' ? 'Switch to Bahasa Melayu' : 'Switch to English'}
          </button>
        </div>

        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-200/70"
          role="tablist"
          aria-label="Paper size selection"
        >
          {(
            [
              { id: 'a5', label: 'A5 Table (148 × 210 mm)' },
              { id: 'a3', label: 'A3 Entrance (297 × 420 mm)' },
            ] as const
          ).map((option) => {
            const active = printSize === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPrintSize(option.id)}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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

      {/* Minimalist Editorial Wedding Stationery Poster */}
      <div
        data-print-size={printSize}
        style={{ containerType: 'inline-size' }}
        className="print-only-card @container relative w-full max-w-[460px] mx-auto aspect-[148/210] bg-[#FAF7F2] text-[#2B2927] overflow-hidden shadow-[0_14px_40px_rgba(28,25,23,0.08)] select-none shrink-0"
      >
        {/* Subtle fine archival paper grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.022]"
          style={{
            backgroundImage:
              'radial-gradient(#57534e 0.55px, transparent 0.55px), radial-gradient(#57534e 0.55px, transparent 0.55px)',
            backgroundSize: '14px 14px',
            backgroundPosition: '0 0, 7px 7px',
          }}
        />

        {/* Contained Bottom-Left Botanical Corner Illustration (zero clipping) */}
        <ContainedBottomLeftBotanical
          sizeCqw={spec.botanicalSizeCqw}
          insetCqw={spec.botanicalInsetCqw}
          accentHex={theme.accentHex}
        />

        {/* 5-Section Editorial Layout Distributed Evenly Across Canvas */}
        <div
          style={{
            paddingTop: `${spec.padTopCqw}cqw`,
            paddingBottom: `${spec.padBottomCqw}cqw`,
            paddingLeft: `${spec.padSideCqw}cqw`,
            paddingRight: `${spec.padSideCqw}cqw`,
          }}
          className="relative z-10 h-full flex flex-col items-center justify-between text-center"
        >
          {/* Section 1: Header (CAPTURE + Restrained Script Every Moment) */}
          <header className="w-full flex flex-col items-center">
            <p
              style={{ fontSize: `${spec.kickerCqw}cqw` }}
              className="font-editorial uppercase tracking-[0.30em] text-[#5C564F] font-medium leading-none"
            >
              {topKicker}
            </p>
            <h1
              style={{ fontSize: `${spec.heroScriptCqw}cqw` }}
              className="font-script leading-[1.08] text-[#2B2927] font-normal mt-[1.2cqw] max-w-[82cqw]"
            >
              {topScript}
            </h1>
          </header>

          {/* Section 2 & Section 3: Clean Focal QR + Clear Serif/Sans Instructions */}
          <div className="w-full flex flex-col items-center">
            {/* Sharp-edged clean white quiet-zone mat (no rounded card, no drop shadow) */}
            <div
              ref={qrCanvasWrapperRef}
              style={{ padding: `${spec.quietZoneCqw}cqw` }}
              className="relative inline-flex items-center justify-center bg-white"
            >
              <div
                style={{
                  width: `${spec.qrWidthCqw}cqw`,
                  height: `${spec.qrWidthCqw}cqw`,
                }}
                className="print-qr-canvas relative flex items-center justify-center"
              >
                <QRCodeCanvas
                  value={guestWallUrl}
                  size={512}
                  level="H"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#262422"
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'block',
                  }}
                />

                {/* Minimal center heart emblem (level="H" error correction) */}
                <div
                  aria-hidden="true"
                  style={{
                    width: `${spec.qrWidthCqw * 0.17}cqw`,
                    height: `${spec.qrWidthCqw * 0.17}cqw`,
                  }}
                  className="pointer-events-none absolute rounded-full bg-white flex items-center justify-center"
                >
                  <Heart
                    className="w-[54%] h-[54%] text-[#8F6B6C] fill-[#8F6B6C]"
                    strokeWidth={1.4}
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Clean Serif Instruction Heading & Readable Malay Copy */}
            <h2
              style={{ fontSize: `${spec.instrHeadingCqw}cqw` }}
              className="font-editorial uppercase tracking-[0.14em] font-semibold text-[#2B2927] mt-[5cqw] leading-snug"
            >
              Scan to Share Your Photos
            </h2>
            <p
              style={{ fontSize: `${spec.instrBodyCqw}cqw` }}
              className="mt-[1.8cqw] leading-[1.48] text-[#57524C] font-normal max-w-[68cqw]"
            >
              {SUPPORTING_MALAY_TEXT}
            </p>
          </div>

          {/* Section 4: Compact Secondary Three Benefits */}
          <div className="w-full flex flex-col items-center">
            <div
              aria-hidden="true"
              className="w-[14cqw] h-px bg-[#D7CFC3] mb-[4.8cqw]"
            />

            <div className="w-full grid grid-cols-3 gap-[2cqw] px-[1cqw]">
              <div className="flex flex-col items-center text-center">
                <Smartphone
                  style={{
                    width: `${spec.iconSizeCqw}cqw`,
                    height: `${spec.iconSizeCqw}cqw`,
                  }}
                  className="text-[#6B655E] mb-[1.3cqw]"
                  strokeWidth={1.15}
                  aria-hidden="true"
                />
                <span
                  style={{ fontSize: `${spec.benefitTextCqw}cqw` }}
                  className="uppercase tracking-[0.05em] font-medium text-[#57524C] leading-[1.32]"
                >
                  Tiada App
                  <br />
                  Diperlukan
                </span>
              </div>

              <div className="flex flex-col items-center text-center">
                <Clock
                  style={{
                    width: `${spec.iconSizeCqw}cqw`,
                    height: `${spec.iconSizeCqw}cqw`,
                  }}
                  className="text-[#6B655E] mb-[1.3cqw]"
                  strokeWidth={1.15}
                  aria-hidden="true"
                />
                <span
                  style={{ fontSize: `${spec.benefitTextCqw}cqw` }}
                  className="uppercase tracking-[0.05em] font-medium text-[#57524C] leading-[1.32]"
                >
                  Kurang Dari
                  <br />
                  1 Minit
                </span>
              </div>

              <div className="flex flex-col items-center text-center">
                <Heart
                  style={{
                    width: `${spec.iconSizeCqw}cqw`,
                    height: `${spec.iconSizeCqw}cqw`,
                  }}
                  className="text-[#6B655E] mb-[1.3cqw]"
                  strokeWidth={1.15}
                  aria-hidden="true"
                />
                <span
                  style={{ fontSize: `${spec.benefitTextCqw}cqw` }}
                  className="uppercase tracking-[0.05em] font-medium text-[#57524C] leading-[1.32]"
                >
                  Terima Kasih
                  <br />
                  Hadir
                </span>
              </div>
            </div>
          </div>

          {/* Section 5: Footer Couple Signature & Subtle Numeric Date */}
          <footer className="w-full flex flex-col items-center">
            <p
              style={{ fontSize: `${spec.coupleNameCqw}cqw` }}
              className="font-editorial uppercase tracking-[0.22em] font-medium text-[#2B2927] leading-none"
            >
              {event.couple_names}
            </p>
            {numericDate && (
              <p
                style={{ fontSize: `${spec.dateTextCqw}cqw` }}
                className="font-editorial tracking-[0.20em] text-[#756E66] font-normal mt-[1.4cqw] tabular-nums leading-none"
              >
                {numericDate}
              </p>
            )}
          </footer>
        </div>
      </div>

      {/* Download & Print Actions (Hidden on Print) */}
      <div className="no-print mt-5 grid grid-cols-2 gap-3 max-w-[460px] w-full mx-auto">
        <button
          type="button"
          onClick={handleDownloadHighResPng}
          style={{ backgroundColor: theme.accentHex, color: theme.textOnAccent }}
          className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
        >
          {downloaded ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">PNG Saved</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                Download {printSize.toUpperCase()} PNG
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-medium bg-white border border-stone-300 text-stone-800 hover:bg-stone-50 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Print {printSize.toUpperCase()} Board</span>
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Subtle Contained Bottom-Left Botanical Watercolour Illustration            */
/* -------------------------------------------------------------------------- */

function ContainedBottomLeftBotanical({
  sizeCqw,
  insetCqw,
  accentHex,
}: {
  sizeCqw: number;
  insetCqw: number;
  accentHex: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      style={{
        width: `${sizeCqw}cqw`,
        height: `${sizeCqw}cqw`,
        left: `${insetCqw}cqw`,
        bottom: `${insetCqw}cqw`,
      }}
      className="pointer-events-none absolute opacity-85"
    >
      {/* Delicate organic stems (contained inside 12..188 coordinate box) */}
      <g stroke={accentHex} strokeWidth="1.05" fill="none" strokeLinecap="round" opacity="0.52">
        <path d="M16 184 C 28 144, 42 104, 58 58" />
        <path d="M18 184 C 54 170, 96 164, 146 168" />
        <path d="M16 182 C 44 144, 72 122, 114 108" />
      </g>

      {/* Soft translucent sage & eucalyptus leaves */}
      <g fill="#95A58E" opacity="0.58">
        <ellipse cx="42" cy="96" rx="8.5" ry="20" transform="rotate(-18 42 96)" />
        <ellipse cx="52" cy="70" rx="7" ry="16" transform="rotate(-6 52 70)" />
        <ellipse cx="26" cy="118" rx="8" ry="18" transform="rotate(-32 26 118)" />
        <ellipse cx="96" cy="170" rx="18" ry="8" transform="rotate(-8 96 170)" />
        <ellipse cx="126" cy="168" rx="15" ry="6.5" transform="rotate(2 126 168)" />
      </g>

      <g fill="#B8C5B1" opacity="0.62">
        <ellipse cx="70" cy="118" rx="9" ry="18" transform="rotate(22 70 118)" />
        <ellipse cx="90" cy="140" rx="14" ry="7.5" transform="rotate(-22 90 140)" />
        <ellipse cx="110" cy="182" rx="15" ry="6.5" transform="rotate(8 110 182)" />
      </g>

      {/* Minimalist translucent cream-blush blossom (upper-left) */}
      <g transform="translate(46, 134)">
        <circle cx="0" cy="-9" r="9.5" fill="#F3E5DA" opacity="0.88" />
        <circle cx="9" cy="-2" r="9" fill="#F3E5DA" opacity="0.85" />
        <circle cx="6" cy="9" r="9" fill="#F3E5DA" opacity="0.82" />
        <circle cx="-7" cy="7" r="9" fill="#F3E5DA" opacity="0.86" />
        <circle cx="-9" cy="-3" r="9" fill="#F3E5DA" opacity="0.88" />
        <circle cx="0" cy="0" r="6" fill="#FAF5EE" />
        <circle cx="0" cy="0" r="2.1" fill="#C4A57B" opacity="0.72" />
      </g>

      {/* Soft dusty-blush rose (bottom-left anchor, well inside frame) */}
      <g transform="translate(42, 166)">
        <circle cx="0" cy="-11" r="11" fill="#E8C6C5" opacity="0.82" />
        <circle cx="11" cy="-3" r="10.5" fill="#E8C6C5" opacity="0.8" />
        <circle cx="8" cy="10" r="10.5" fill="#E8C6C5" opacity="0.78" />
        <circle cx="-9" cy="8" r="10.5" fill="#E8C6C5" opacity="0.8" />
        <circle cx="-11" cy="-3" r="10.5" fill="#E8C6C5" opacity="0.82" />
        <circle cx="0" cy="0" r="7.5" fill="#F2D7D6" />
        <path
          d="M-3.5 -1.5 C -1 -5.5, 4.5 -4.5, 5 0 C 5.5 4, -1 5.5, -4 2.5"
          fill="none"
          stroke="#BA8B8C"
          strokeWidth="0.95"
          strokeLinecap="round"
        />
      </g>

      {/* Subtle baby's-breath / waxflower accents */}
      <circle cx="62" cy="96" r="3" fill="#F5ECE2" stroke="#D5C0A7" strokeWidth="0.6" />
      <circle cx="104" cy="112" r="2.8" fill="#F5ECE2" stroke="#D5C0A7" strokeWidth="0.6" />
      <circle cx="138" cy="166" r="2.8" fill="#EED3D2" stroke="#C59898" strokeWidth="0.6" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* High-Res Canvas Drawing Helpers                                            */
/* -------------------------------------------------------------------------- */

function drawCanvasContainedBotanical(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  accentHex: string
) {
  const s = sizePx / 200;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = 0.85;

  // Stems
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16, 184);
  ctx.bezierCurveTo(28, 144, 42, 104, 58, 58);
  ctx.moveTo(18, 184);
  ctx.bezierCurveTo(54, 170, 96, 164, 146, 168);
  ctx.moveTo(16, 182);
  ctx.bezierCurveTo(44, 144, 72, 122, 114, 108);
  ctx.stroke();

  const drawLeaf = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    deg: number,
    color: string,
    alpha: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawLeaf(42, 96, 8.5, 20, -18, '#95A58E', 0.55);
  drawLeaf(52, 70, 7, 16, -6, '#95A58E', 0.55);
  drawLeaf(26, 118, 8, 18, -32, '#95A58E', 0.55);
  drawLeaf(96, 170, 18, 8, -8, '#95A58E', 0.55);
  drawLeaf(126, 168, 15, 6.5, 2, '#95A58E', 0.55);

  drawLeaf(70, 118, 9, 18, 22, '#B8C5B1', 0.6);
  drawLeaf(90, 140, 14, 7.5, -22, '#B8C5B1', 0.6);
  drawLeaf(110, 182, 15, 6.5, 8, '#B8C5B1', 0.6);

  // Cream blossom
  const drawBloom = (
    bx: number,
    by: number,
    r: number,
    petalColor: string,
    centerColor: string
  ) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = petalColor;
    ctx.globalAlpha = 0.85;
    [
      [0, -r],
      [r * 0.95, -r * 0.25],
      [r * 0.65, r * 0.85],
      [-r * 0.72, r * 0.75],
      [-r * 0.95, -r * 0.25],
    ].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = centerColor;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBloom(46, 134, 9.5, '#F3E5DA', '#FAF5EE');
  drawBloom(42, 166, 11, '#E8C6C5', '#F2D7D6');

  ctx.restore();
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  letterSpacingPx: number
) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * letterSpacingPx;

  let cursorX = centerX - totalWidth / 2;
  ctx.save();
  ctx.textAlign = 'left';
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cursorX, y);
    cursorX += widths[i] + letterSpacingPx;
  });
  ctx.restore();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineHeight);
  });
}

function drawCanvasTinyHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.bezierCurveTo(-size * 0.9, -size * 0.2, -size * 0.55, -size * 0.85, 0, -size * 0.3);
  ctx.bezierCurveTo(size * 0.55, -size * 0.85, size * 0.9, -size * 0.2, 0, size * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCanvasPhoneIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  stroke: string,
  lineWidth: number
) {
  const w = size * 1.15;
  const h = size * 1.8;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = size * 0.24;
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, y + h - size * 0.28, lineWidth * 0.65, 0, Math.PI * 2);
  ctx.fillStyle = stroke;
  ctx.fill();
  ctx.restore();
}

function drawCanvasClockIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  stroke: string,
  lineWidth: number
) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.5);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.38, cy + r * 0.24);
  ctx.stroke();
  ctx.restore();
}

function drawCanvasOutlineHeartIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  stroke: string,
  lineWidth: number
) {
  ctx.save();
  ctx.translate(cx, cy + size * 0.15);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.65);
  ctx.bezierCurveTo(-size * 1.15, -size * 0.15, -size * 0.72, -size * 1.05, 0, -size * 0.38);
  ctx.bezierCurveTo(size * 0.72, -size * 1.05, size * 1.15, -size * 0.15, 0, size * 0.65);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function formatNumericWeddingDate(rawDate?: string | null): string {
  if (!rawDate) return '';
  const trimmed = rawDate.trim();
  if (!trimmed) return '';

  if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(trimmed)) {
    const parts = trimmed.split(/[./-]/);
    const dd = parts[0].padStart(2, '0');
    const mm = parts[1].padStart(2, '0');
    const yy = parts[2].slice(-2).padStart(2, '0');
    return `${dd}.${mm}.${yy}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yy = String(parsed.getFullYear()).slice(-2);
    return `${dd}.${mm}.${yy}`;
  }

  return trimmed;
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
