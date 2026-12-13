import { Check, CircleAlert, Smartphone } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../ui/cn';
import { Qr } from '../ui/Qr';
import type { LinkState } from '../link/receiver';
import { sizeText } from './format';

const Badge = ({ tone, children }: { tone: 'accent' | 'danger' | 'up'; children: ReactNode }) => (
  <div
    className={cn(
      'flex size-12 items-center justify-center rounded-full',
      tone === 'accent' && 'bg-accent-tile text-accent',
      tone === 'danger' && 'bg-danger-surface text-danger',
      tone === 'up' && 'bg-up-surface text-up',
    )}
  >
    {children}
  </div>
);

function Dot({ tone, children }: { tone: 'info' | 'accent' | 'danger'; children: string }) {
  return (
    <div className="mt-3 flex items-center justify-center gap-2 text-[13px] text-text-muted">
      <span
        className={cn(
          'size-2 rounded-full',
          tone === 'info' && 'bg-info',
          tone === 'accent' && 'bg-accent',
          tone === 'danger' && 'bg-danger',
        )}
      />
      {children}
    </div>
  );
}

/** The card where the QR is: the QR, then each moment of the link in its place (mockups 278 and 279). */
export function LinkVisual({
  state,
  link,
  size = 224,
  receivedAt,
}: {
  state: LinkState;
  /** The last QR shown, kept faded under "Ligando" and "Não deu para ligar". */
  link: string | null;
  size?: number;
  receivedAt?: string;
}) {
  const frame = 'flex flex-col items-center justify-center';
  if (state.step === 'starting' || (state.step === 'waiting' && !link)) {
    return (
      <div
        className={cn(frame, 'rounded-[14px] bg-surface-2')}
        style={{ width: size, height: size }}
        aria-busy
      />
    );
  }
  if (state.step === 'waiting') {
    return (
      <div className={frame}>
        <Qr text={state.link} size={size} />
        <Dot tone="info">Esperando o celular</Dot>
      </div>
    );
  }
  const faded = (center: ReactNode) =>
    link ? (
      <Qr text={link} size={size} faded center={center} />
    ) : (
      <div
        className="flex items-center justify-center rounded-[14px] bg-surface-2"
        style={{ width: size, height: size }}
      >
        {center}
      </div>
    );
  if (state.step === 'linking' || state.step === 'confirming') {
    return (
      <div className={frame}>
        {faded(
          <Badge tone="accent">
            <Smartphone size={22} />
          </Badge>,
        )}
        <Dot tone="accent">Celular encontrado</Dot>
      </div>
    );
  }
  if (state.step === 'failed') {
    return (
      <div className={frame}>
        {faded(
          <Badge tone="danger">
            <CircleAlert size={22} />
          </Badge>,
        )}
        <Dot tone="danger">Não ligou</Dot>
      </div>
    );
  }
  if (state.step === 'done') {
    return (
      <div className={cn(frame, 'gap-3')} style={{ width: size, height: size }}>
        <Badge tone="up">
          <Check size={22} />
        </Badge>
        <div className="font-condensed text-[26px]">Dados recebidos</div>
        {receivedAt && <div className="text-[13px] text-text-muted">do celular, {receivedAt}</div>}
      </div>
    );
  }
  const received = state.step === 'receiving' ? state.received : 1;
  const total = state.step === 'receiving' ? state.size : 1;
  const percent = Math.min(100, Math.floor((received / total) * 100));
  return (
    <div className={cn(frame, 'gap-4')} style={{ width: size, height: size }}>
      <Badge tone="accent">
        <Smartphone size={22} />
      </Badge>
      <div className="font-condensed text-[48px] leading-none" aria-live="polite">
        {percent}%
      </div>
      <div className="h-1.5 w-[80%] overflow-hidden rounded-full bg-line-2">
        <div
          className="h-full rounded-full bg-accent transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      {state.step === 'receiving' && (
        <div className="text-[13px] text-text-muted">
          {sizeText(received).replace(/ (MB|KB)$/, '')} de {sizeText(total)}
        </div>
      )}
    </div>
  );
}
