import { useRef, useState } from 'react';
import { ArrowLeft, Check, Download, Printer } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import type { PhotoEvent, ThemePreset } from '../types';

interface QrStandeeViewProps {
  event: PhotoEvent;
  theme: ThemePreset;
  onBackToWall: () => void;
}

export function QrStandeeView({ event, theme, onBackToWall }: QrStandeeViewProps) {
  const qrCanvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  const guestWallUrl = `${window.location.origin}/?c=${encodeURIComponent(event.event_slug)}`;

  const handleDownloadQrPng = () => {
    const sourceCanvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!sourceCanvas) return;

    // Compose a crisp 900x1140 printable PNG card containing couple names, QR code, and prompt
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 900;
    exportCanvas.height = 1140;
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) {
      const fallbackUrl = sourceCanvas.toDataURL('image/png');
      triggerPngDownload(fallbackUrl, `${event.event_slug}-qr-standee.png`);
      return;
    }

    // Warm ivory stationery background
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    // Subtle hairline inner frame
    ctx.strokeStyle = '#D6D3D1';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, exportCanvas.width - 72, exportCanvas.height - 72);

    // Top event title & date
    ctx.fillStyle = '#78716C';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const metaLine = [event.event_title, event.wedding_date].filter(Boolean).join(' · ');
    ctx.fillText(metaLine.toUpperCase(), exportCanvas.width / 2, 128);

    // Couple names
    ctx.fillStyle = '#1C1917';
    ctx.font = '500 68px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(event.couple_names, exportCanvas.width / 2, 212);

    // Accent hairline divider
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(exportCanvas.width / 2 - 48, 250);
    ctx.lineTo(exportCanvas.width / 2 + 48, 250);
    ctx.stroke();

    // White QR mat
    const qrBoxSize = 500;
    const qrBoxX = (exportCanvas.width - qrBoxSize) / 2;
    const qrBoxY = 300;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
    ctx.strokeStyle = '#E7E5E4';
    ctx.lineWidth = 2;
    ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

    // Draw QR code inside mat
    const qrPadding = 28;
    ctx.drawImage(
      sourceCanvas,
      qrBoxX + qrPadding,
      qrBoxY + qrPadding,
      qrBoxSize - qrPadding * 2,
      qrBoxSize - qrPadding * 2
    );

    // Standee heading & subtitle
    ctx.fillStyle = '#1C1917';
    ctx.font = '500 38px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Snap, Share & Celebrate With Us', exportCanvas.width / 2, 892);

    ctx.fillStyle = '#57534E';
    ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Scan to Share Photos & 15s Videos', exportCanvas.width / 2, 944);

    ctx.fillStyle = '#A8A29E';
    ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(guestWallUrl.replace(/^https?:\/\//, ''), exportCanvas.width / 2, 1020);

    const pngDataUrl = exportCanvas.toDataURL('image/png');
    triggerPngDownload(pngDataUrl, `${event.event_slug}-qr-standee.png`);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div className="px-5 py-6 min-h-screen flex flex-col">
      <div className="no-print flex items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBackToWall}
          className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Wall</span>
        </button>

        <span className="text-xs text-stone-500">Venue Table Standee</span>
      </div>

      {/* Printable Stationery Card */}
      <div className="print-only-card bg-white border border-stone-200 rounded-2xl p-7 sm:p-9 text-center shadow-[0_8px_30px_rgba(28,25,23,0.05)]">
        <div className="border border-stone-200/80 rounded-xl px-5 py-8">
          <p className="text-[11px] uppercase tracking-[0.2em] text-stone-500">
            {[event.event_title, event.wedding_date].filter(Boolean).join(' · ')}
          </p>

          <h1 className="font-editorial text-4xl font-medium text-stone-900 mt-3 text-balance">
            {event.couple_names}
          </h1>

          <div
            className="w-12 h-[1.5px] mx-auto my-5"
            style={{ backgroundColor: theme.accentHex }}
            aria-hidden="true"
          />

          <div
            ref={qrCanvasWrapperRef}
            className="inline-flex items-center justify-center p-4 bg-white border border-stone-200 rounded-2xl shadow-xs"
          >
            <QRCodeCanvas
              value={guestWallUrl}
              size={512}
              level="H"
              includeMargin={false}
              bgColor="#FFFFFF"
              fgColor="#1C1917"
              style={{ width: '208px', height: '208px' }}
            />
          </div>

          <h2 className="font-editorial text-2xl font-medium text-stone-900 mt-6 text-balance">
            Snap, Share &amp; Celebrate With Us
          </h2>
          <p className="mt-1.5 text-sm text-stone-600">
            Scan to Share Photos &amp; 15s Videos
          </p>

          <p className="mt-5 text-[11px] text-stone-400 break-all">
            {guestWallUrl}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="no-print mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleDownloadQrPng}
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
              <span className="whitespace-nowrap">Download QR PNG</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-medium bg-white border border-stone-300 text-stone-800 hover:bg-stone-50 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Print Standee</span>
        </button>
      </div>
    </div>
  );
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
