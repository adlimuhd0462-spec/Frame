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

export function QrStandeeView({ event, theme, onBackToWall }: QrStandeeViewProps) {
  const qrCanvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const [printSize, setPrintSize] = useState<BoardPrintSize>('a5');
  const [headlineLang, setHeadlineLang] = useState<HeadlineLanguage>('en');
  const [downloaded, setDownloaded] = useState(false);

  const guestWallUrl = `${window.location.origin}/?c=${encodeURIComponent(event.event_slug)}`;
  const numericDate = formatNumericWeddingDate(event.wedding_date);
  const topKicker = headlineLang === 'en' ? 'CAPTURE' : 'ABADIKAN';
  const topScript = headlineLang === 'en' ? 'Every Moment' : 'Setiap Kenangan';

  const handleDownloadHighResPng = async () => {
    const sourceCanvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!sourceCanvas) return;

    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if FontFaceSet check fails
    }

    // A5 Table (148x210mm @ 300dpi -> 1748x2480, QR 38mm -> 449px)
    // A3 Entrance (297x420mm -> 2480x3508 crisp print canvas, QR 85mm -> 710px)
    const isA3 = printSize === 'a3';
    const W = isA3 ? 2480 : 1748;
    const H = isA3 ? 3508 : 2480;
    const scale = W / 1748;
    const qrTargetPx = isA3 ? 710 : 449;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = W;
    exportCanvas.height = H;
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) {
      triggerPngDownload(sourceCanvas.toDataURL('image/png'), `${event.event_slug}-${printSize}.png`);
      return;
    }

    // 1. Matte Ivory / Pearl-White Foamboard Background (#F9F7F4)
    ctx.fillStyle = '#F9F7F4';
    ctx.fillRect(0, 0, W, H);

    // Subtle soft studio warmth
    const radial = ctx.createRadialGradient(W * 0.5, H * 0.36, 40 * scale, W * 0.5, H * 0.4, W * 0.85);
    radial.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    radial.addColorStop(1, 'rgba(235, 229, 219, 0.16)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, W, H);

    // Subtle matte grain
    ctx.fillStyle = 'rgba(120, 113, 108, 0.014)';
    for (let i = 0; i < 3200; i++) {
      const gx = (i * 7919) % W;
      const gy = (i * 6271) % H;
      ctx.fillRect(gx, gy, 2 * scale, 2 * scale);
    }

    // 2. Bottom-Left Lush Blush-Rose, Cream-Peony & Sage-Eucalyptus Bouquet
    drawCanvasBottomLeftBouquet(ctx, W, H);

    // 3. Top Headline: Uppercase Serif above Flowing Calligraphy Script
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#57534E';
    ctx.font = `500 ${Math.round(38 * scale)}px "Cormorant Garamond", Georgia, serif`;
    drawSpacedText(ctx, topKicker, W / 2, 275 * scale, 11 * scale);

    ctx.fillStyle = '#292524';
    ctx.font = `400 ${Math.round(142 * scale)}px "Great Vibes", "Cormorant Garamond", cursive`;
    ctx.fillText(topScript, W / 2, 410 * scale);

    // 4. Centered Frameless High-Contrast QR Code (38mm on A5, 85mm on A3)
    const qrX = (W - qrTargetPx) / 2;
    const qrY = (H * 0.42) - qrTargetPx / 2;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas, qrX, qrY, qrTargetPx, qrTargetPx);
    ctx.imageSmoothingEnabled = true;

    // Tiny decorative floral/heart emblem centered inside QR code (level="H" safe)
    const emblemR = qrTargetPx * 0.095;
    const emblemCx = W / 2;
    const emblemCy = qrY + qrTargetPx / 2;

    ctx.save();
    ctx.fillStyle = '#F9F7F4';
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tiny petal ring + heart inside QR emblem
    ctx.strokeStyle = 'rgba(139, 157, 131, 0.55)';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemR * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    drawCanvasTinyHeart(ctx, emblemCx, emblemCy + emblemR * 0.06, emblemR * 0.48, '#B88486');
    ctx.restore();

    // 5. Calligraphy Subtitle & Bilingual Instruction directly below QR
    const belowQrY = qrY + qrTargetPx;

    ctx.fillStyle = '#292524';
    ctx.font = `400 ${Math.round(86 * scale)}px "Great Vibes", "Cormorant Garamond", cursive`;
    ctx.fillText('Scan & Upload Your Photos', W / 2, belowQrY + 135 * scale);

    ctx.fillStyle = '#57534E';
    ctx.font = `400 ${Math.round(32 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      'Scan QR untuk kongsi gambar & video (15s) ketika majlis',
      W / 2,
      belowQrY + 205 * scale
    );

    // 6. 3-Column Minimal Thin Line-Art Icons
    const iconsY = belowQrY + 345 * scale;
    const colXs = [W * 0.25, W * 0.5, W * 0.75];
    const iconStroke = '#57534E';
    const iconLineWidth = Math.max(2, 2.6 * scale);

    // Col 1: Phone icon
    drawCanvasPhoneIcon(ctx, colXs[0], iconsY, 26 * scale, iconStroke, iconLineWidth);
    // Col 2: Clock icon
    drawCanvasClockIcon(ctx, colXs[1], iconsY, 24 * scale, iconStroke, iconLineWidth);
    // Col 3: Heart icon
    drawCanvasOutlineHeartIcon(ctx, colXs[2], iconsY, 24 * scale, iconStroke, iconLineWidth);

    ctx.fillStyle = '#44403C';
    ctx.font = `500 ${Math.round(21 * scale)}px "Plus Jakarta Sans", sans-serif`;
    const captions = [
      'TIADA APP DIPERLUKAN',
      'KURANG DARI 1 MINIT',
      'TERIMA KASIH HADIR',
    ];
    captions.forEach((cap, idx) => {
      drawSpacedText(ctx, cap, colXs[idx], iconsY + 68 * scale, 2.2 * scale);
    });

    // 7. Couple Signature Footer
    const footerY = H - 230 * scale;
    ctx.fillStyle = '#1C1917';
    ctx.font = `500 ${Math.round(48 * scale)}px "Cormorant Garamond", Georgia, serif`;
    drawSpacedText(ctx, event.couple_names.toUpperCase(), W / 2, footerY, 10 * scale);

    if (numericDate) {
      ctx.fillStyle = '#78716C';
      ctx.font = `400 ${Math.round(30 * scale)}px "Cormorant Garamond", Georgia, serif`;
      drawSpacedText(ctx, numericDate, W / 2, footerY + 58 * scale, 7 * scale);
    }

    const pngDataUrl = exportCanvas.toDataURL('image/png');
    triggerPngDownload(pngDataUrl, `${event.event_slug}-${printSize}-welcome-board.png`);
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

        <span className="text-xs text-stone-500">Printable Welcome Board</span>
      </div>

      {/* Size & Wording Controls (Hidden on Print) */}
      <div className="no-print mb-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-stone-500">Board Size</span>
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
          aria-label="Print size"
        >
          {(
            [
              { id: 'a5', label: 'A5 Table (38mm QR)' },
              { id: 'a3', label: 'A3 Entrance (85mm QR)' },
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
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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

      {/* Luxury Malaysian Wedding Welcome Easel Board (Frameless Matte Ivory #F9F7F4) */}
      <div
        data-print-size={printSize}
        className="print-only-card relative w-[380px] h-[537px] max-w-full mx-auto aspect-[1/1.414] bg-[#F9F7F4] text-stone-800 overflow-hidden shadow-[0_18px_50px_rgba(28,25,23,0.10)] select-none shrink-0"
      >
        {/* Subtle fine matte foamboard paper texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.028]"
          style={{
            backgroundImage:
              'radial-gradient(#57534e 0.55px, transparent 0.55px), radial-gradient(#57534e 0.55px, transparent 0.55px)',
            backgroundSize: '14px 14px',
            backgroundPosition: '0 0, 7px 7px',
          }}
        />

        {/* Bottom-Left Blush-Rose, Cream-Peony & Sage-Eucalyptus Floral Bouquet */}
        <BottomLeftFloralBouquet />

        {/* Board Content */}
        <div className="relative z-10 h-full flex flex-col items-center justify-between px-6 pt-9 pb-7 text-center">
          {/* Top Headline: Crisp Uppercase Serif + Flowing Calligraphy Script */}
          <header className="w-full flex flex-col items-center">
            <p className="font-editorial text-[11px] uppercase tracking-[0.28em] text-stone-600 font-medium">
              {topKicker}
            </p>
            <h1 className="font-script text-[2.65rem] leading-[1.05] text-stone-800 font-normal mt-0.5">
              {topScript}
            </h1>
          </header>

          {/* Centered Frameless High-Contrast QR Code with Tiny Center Emblem */}
          <div className="flex flex-col items-center my-1">
            <div ref={qrCanvasWrapperRef} className="relative inline-flex items-center justify-center">
              <QRCodeCanvas
                value={guestWallUrl}
                size={300}
                level="H"
                includeMargin={false}
                bgColor="#F9F7F4"
                fgColor="#1C1917"
                style={{
                  width: '150px',
                  height: '150px',
                  maxWidth: '150px',
                  maxHeight: '150px',
                }}
                className="print-qr-canvas w-[150px] h-[150px] max-w-[150px] max-h-[150px] mx-auto block"
              />

              {/* Subtle centered floral/heart badge (level="H" handles up to 30% occlusion) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-7 h-7 rounded-full bg-[#F9F7F4] flex items-center justify-center"
              >
                <div className="w-5 h-5 rounded-full border border-[#8DA187]/55 flex items-center justify-center">
                  <Heart
                    className="w-2.5 h-2.5 text-[#B88486] fill-[#D9A7A9]"
                    strokeWidth={1.6}
                  />
                </div>
              </div>
            </div>

            {/* Calligraphy Subtitle & Bilingual Instruction */}
            <p className="font-script text-[1.85rem] leading-tight text-stone-800 mt-3.5">
              Scan &amp; Upload Your Photos
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-stone-600 max-w-[270px]">
              Scan QR untuk kongsi gambar &amp; video (15s) ketika majlis
            </p>
          </div>

          {/* 3-Column Minimal Thin-Line Icons + Couple Signature Footer */}
          <div className="w-full flex flex-col items-center">
            <div className="w-full grid grid-cols-3 gap-2 pt-2">
              <div className="flex flex-col items-center text-center">
                <Smartphone
                  className="w-4 h-4 text-stone-600 mb-1.5"
                  strokeWidth={1.25}
                  aria-hidden="true"
                />
                <span className="text-[7px] uppercase tracking-[0.12em] font-medium text-stone-600 leading-tight">
                  Tiada App Diperlukan
                </span>
              </div>

              <div className="flex flex-col items-center text-center">
                <Clock
                  className="w-4 h-4 text-stone-600 mb-1.5"
                  strokeWidth={1.25}
                  aria-hidden="true"
                />
                <span className="text-[7px] uppercase tracking-[0.12em] font-medium text-stone-600 leading-tight">
                  Kurang Dari 1 Minit
                </span>
              </div>

              <div className="flex flex-col items-center text-center">
                <Heart
                  className="w-4 h-4 text-stone-600 mb-1.5"
                  strokeWidth={1.25}
                  aria-hidden="true"
                />
                <span className="text-[7px] uppercase tracking-[0.12em] font-medium text-stone-600 leading-tight">
                  Terima Kasih Hadir
                </span>
              </div>
            </div>

            {/* Spaced Uppercase Serif Couple Signature & Numeric Date */}
            <footer className="mt-5 flex flex-col items-center">
              <p className="font-editorial text-sm uppercase tracking-[0.26em] font-medium text-stone-900">
                {event.couple_names}
              </p>
              {numericDate && (
                <p className="font-editorial text-[11px] tracking-[0.22em] text-stone-500 mt-0.5 tabular-nums">
                  {numericDate}
                </p>
              )}
            </footer>
          </div>
        </div>
      </div>

      {/* Download & Print Actions (Hidden on Print) */}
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
/* Bottom-Left Blush-Rose, Cream-Peony & Sage-Eucalyptus Bouquet SVG           */
/* -------------------------------------------------------------------------- */

function BottomLeftFloralBouquet() {
  return (
    <svg
      viewBox="0 0 220 220"
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-2 -left-2 w-[132px] h-[132px] opacity-95"
    >
      <defs>
        <radialGradient id="blushRose" cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#F8E2E2" />
          <stop offset="65%" stopColor="#E6B8BA" />
          <stop offset="100%" stopColor="#D3969A" />
        </radialGradient>
        <radialGradient id="creamPeony" cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="65%" stopColor="#F4E7D7" />
          <stop offset="100%" stopColor="#E4CEB4" />
        </radialGradient>
      </defs>

      {/* Delicate botanical stems */}
      <g stroke="#7C8E74" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.65">
        <path d="M18 214 C 34 166, 52 126, 72 72" />
        <path d="M26 212 C 62 186, 108 168, 162 160" />
        <path d="M14 198 C 44 152, 74 128, 118 106" />
      </g>

      {/* Sage-eucalyptus foliage (back layer) */}
      <g fill="#8DA187" opacity="0.72">
        <ellipse cx="48" cy="108" rx="11" ry="24" transform="rotate(-24 48 108)" />
        <ellipse cx="64" cy="84" rx="9" ry="20" transform="rotate(-10 64 84)" />
        <ellipse cx="30" cy="128" rx="10" ry="21" transform="rotate(-38 30 128)" />
        <ellipse cx="106" cy="178" rx="22" ry="10" transform="rotate(-14 106 178)" />
        <ellipse cx="136" cy="168" rx="19" ry="8.5" transform="rotate(-6 136 168)" />
        <ellipse cx="118" cy="196" rx="21" ry="9" transform="rotate(8 118 196)" />
      </g>

      {/* Lighter eucalyptus accents */}
      <g fill="#B1C1AA" opacity="0.75">
        <ellipse cx="80" cy="126" rx="12" ry="22" transform="rotate(18 80 126)" />
        <ellipse cx="96" cy="148" rx="16" ry="9" transform="rotate(-26 96 148)" />
        <ellipse cx="18" cy="154" rx="9" ry="18" transform="rotate(-48 18 154)" />
        <ellipse cx="156" cy="184" rx="15" ry="7.5" transform="rotate(4 156 184)" />
      </g>

      {/* Cream Peony (upper-left bloom) */}
      <g transform="translate(46, 146)">
        <circle cx="0" cy="-14" r="15" fill="url(#creamPeony)" opacity="0.95" />
        <circle cx="14" cy="-3" r="14" fill="url(#creamPeony)" opacity="0.92" />
        <circle cx="9" cy="13" r="14" fill="url(#creamPeony)" opacity="0.9" />
        <circle cx="-11" cy="11" r="14" fill="url(#creamPeony)" opacity="0.92" />
        <circle cx="-13" cy="-5" r="14" fill="url(#creamPeony)" opacity="0.94" />
        <circle cx="0" cy="0" r="12" fill="#FBF5EC" />
        <path
          d="M-5 -2 C -2 -7, 5 -6, 6 -1 C 7 5, -1 7, -6 3"
          fill="none"
          stroke="#D7BD9C"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="0" cy="0" r="2.6" fill="#C9A875" opacity="0.8" />
      </g>

      {/* Lush Blush Rose (anchor bottom-left bloom) */}
      <g transform="translate(36, 190)">
        <circle cx="0" cy="-18" r="18" fill="url(#blushRose)" opacity="0.92" />
        <circle cx="17" cy="-6" r="17" fill="url(#blushRose)" opacity="0.9" />
        <circle cx="12" cy="15" r="17" fill="url(#blushRose)" opacity="0.88" />
        <circle cx="-14" cy="14" r="17" fill="url(#blushRose)" opacity="0.9" />
        <circle cx="-17" cy="-5" r="17" fill="url(#blushRose)" opacity="0.92" />
        <circle cx="0" cy="0" r="14" fill="#F2CFD0" />
        <path
          d="M-6 -3 C -2 -9, 7 -8, 8 -1 C 9 6, -1 9, -7 4 C -9 0, -4 -4, 1 -2"
          fill="none"
          stroke="#C88A8E"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </g>

      {/* Secondary Blush Rosebud (rightward cluster) */}
      <g transform="translate(86, 188)">
        <circle cx="0" cy="-12" r="13" fill="url(#blushRose)" opacity="0.9" />
        <circle cx="12" cy="1" r="12" fill="url(#blushRose)" opacity="0.88" />
        <circle cx="-11" cy="4" r="12" fill="url(#blushRose)" opacity="0.9" />
        <circle cx="0" cy="0" r="9" fill="#F5DADC" />
        <path
          d="M-4 -2 C -1 -6, 4 -5, 4 0 C 4 4, -2 5, -4 2"
          fill="none"
          stroke="#C88A8E"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </g>

      {/* Tiny Cream Buds */}
      <circle cx="62" cy="108" r="4.5" fill="#F8EFE2" stroke="#D8C2A6" strokeWidth="0.8" />
      <circle cx="126" cy="164" r="4.2" fill="#F4D3D5" stroke="#C88A8E" strokeWidth="0.8" />
      <circle cx="90" cy="134" r="3.6" fill="#F8EFE2" stroke="#D8C2A6" strokeWidth="0.8" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* High-Res Canvas Drawing Helpers                                            */
/* -------------------------------------------------------------------------- */

function drawCanvasBottomLeftBouquet(
  ctx: CanvasRenderingContext2D,
  _w: number,
  h: number
) {
  const s = h / 2480; // Scaled cleanly for both A5 (2480) and A3 (3508)
  ctx.save();
  ctx.translate(-12 * s, h - 620 * s);
  ctx.scale(2.9 * s, 2.9 * s);

  // Stems
  ctx.strokeStyle = 'rgba(124, 142, 116, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(18, 214);
  ctx.bezierCurveTo(34, 166, 52, 126, 72, 72);
  ctx.moveTo(26, 212);
  ctx.bezierCurveTo(62, 186, 108, 168, 162, 160);
  ctx.moveTo(14, 198);
  ctx.bezierCurveTo(44, 152, 74, 128, 118, 106);
  ctx.stroke();

  const drawLeaf = (cx: number, cy: number, rx: number, ry: number, deg: number, color: string, alpha: number) => {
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

  // Back sage leaves
  drawLeaf(48, 108, 11, 24, -24, '#8DA187', 0.72);
  drawLeaf(64, 84, 9, 20, -10, '#8DA187', 0.72);
  drawLeaf(30, 128, 10, 21, -38, '#8DA187', 0.72);
  drawLeaf(106, 178, 22, 10, -14, '#8DA187', 0.72);
  drawLeaf(136, 168, 19, 8.5, -6, '#8DA187', 0.72);
  drawLeaf(118, 196, 21, 9, 8, '#8DA187', 0.72);

  // Front eucalyptus leaves
  drawLeaf(80, 126, 12, 22, 18, '#B1C1AA', 0.75);
  drawLeaf(96, 148, 16, 9, -26, '#B1C1AA', 0.75);
  drawLeaf(18, 154, 9, 18, -48, '#B1C1AA', 0.75);
  drawLeaf(156, 184, 15, 7.5, 4, '#B1C1AA', 0.75);

  const drawRoseCluster = (
    cx: number,
    cy: number,
    r: number,
    outerColor: string,
    innerColor: string,
    strokeColor: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = outerColor;
    ctx.globalAlpha = 0.92;
    const offsets = [
      [0, -r],
      [r * 0.95, -r * 0.3],
      [r * 0.65, r * 0.85],
      [-r * 0.75, r * 0.8],
      [-r * 0.95, -r * 0.3],
    ];
    offsets.forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.arc(ox, oy, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = innerColor;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0.2, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
  };

  drawRoseCluster(46, 146, 15, '#EFE0CA', '#FBF5EC', '#D7BD9C');
  drawRoseCluster(36, 190, 18, '#E6B8BA', '#F2CFD0', '#C88A8E');
  drawRoseCluster(86, 188, 12, '#E6B8BA', '#F5DADC', '#C88A8E');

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

  // Already numeric like 03.04.27 or 14/12/2026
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
