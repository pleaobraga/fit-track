import { create } from 'qrcode';
import { useMemo, type ReactNode } from 'react';

import { AppIcon } from './AppIcon';
import { cn } from './cn';

/**
 * A QR code of `text` with the app's icon in the middle (mockup 278). The highest error correction
 * (H, 30%) lets the phone read it with the middle covered; the icon covers less than that.
 */
export function Qr({
  text,
  size = 224,
  faded = false,
  center,
}: {
  text: string;
  size?: number;
  /** Dimmed under a state drawn over it (279). */
  faded?: boolean;
  /** Drawn in the middle instead of the icon. */
  center?: ReactNode;
}) {
  const { count, path } = useMemo(() => {
    const qr = create(text, { errorCorrectionLevel: 'H' });
    const n = qr.modules.size;
    let d = '';
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        if (qr.modules.get(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { count: n, path: d };
  }, [text]);
  const quiet = 2;
  const box = count + quiet * 2;
  const middle = Math.round(size * 0.22);
  return (
    <div
      className={cn(
        'relative rounded-[14px] bg-white p-1 transition-opacity',
        faded && 'opacity-25',
      )}
      style={{ width: size, height: size }}
      data-qr={text}
    >
      <svg
        viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
        width="100%"
        height="100%"
        shapeRendering="crispEdges"
        role="img"
        aria-label="Código QR para ligar o celular"
      >
        <path d={path} fill="#07131A" />
      </svg>
      <div
        className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[22%] bg-white"
        style={{ width: middle + 8, height: middle + 8 }}
      >
        {center ?? <AppIcon size={middle} />}
      </div>
    </div>
  );
}
