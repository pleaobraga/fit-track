import { useState } from 'react';

import { formatTime } from '@/domain/dates';

import { AppIcon } from '../ui/AppIcon';
import { Button } from '../ui/Button';
import { useLink } from '../app/useLink';
import { LinkVisual } from '../app/LinkVisual';
import { stateTexts } from '../app/linkTexts';
import type { LinkState } from '../link/receiver';

const STEPS = [
  ['Aponte a câmera do celular para o código', 'A câmera comum do Android já reconhece.'],
  ['Toque em “Abrir no Fit Track”', 'Ou, no app: Configurações › Ligar ao computador.'],
  ['Pronto', 'Os seus dados chegam em poucos segundos.'],
] as const;

/** Top bar of the pages without data: the icon, the name, "no computador". */
export function TopBar() {
  return (
    <header className="flex h-16 flex-none items-center gap-3 border-b border-line-1 px-8">
      <AppIcon size={28} />
      <span className="font-condensed text-[22px]">fit-track</span>
      <span className="text-[13px] text-text-faint">no computador</span>
    </header>
  );
}

/** The page before any data (mockups 277 option 1, 278 and 279): the QR and what happens after it is read. */
export function FirstPage() {
  const { state, link, doneAt, retry, log } = useLink(() => {});
  /** The state in which the log was copied: "Log copiado" lasts until the next try. */
  const [copiedIn, setCopiedIn] = useState<LinkState | null>(null);
  const copied = copiedIn === state;
  const texts = stateTexts(state);
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="flex flex-1 items-center justify-center overflow-y-auto px-8 py-10">
        <div className="flex flex-wrap items-center justify-center gap-14">
          <div className="rounded-[20px] border border-line-1 bg-surface-1 p-4 pb-3">
            <LinkVisual
              state={state}
              link={link}
              size={300}
              receivedAt={doneAt ? `hoje às ${formatTime(doneAt)}` : undefined}
            />
          </div>
          <div className="w-[460px] max-w-full">
            {texts ? (
              <>
                <h1 className="font-condensed text-[44px] leading-[1.05]">{texts.title}</h1>
                <p className="mt-3 text-[16px] leading-6 text-text-secondary">{texts.body}</p>
                {state.step === 'failed' && (
                  <div className="mt-6 flex gap-3">
                    <Button onClick={retry}>Tentar de novo</Button>
                    <Button
                      kind="line"
                      onClick={() => {
                        void navigator.clipboard.writeText(log()).then(() => setCopiedIn(state));
                      }}
                    >
                      {copied ? 'Log copiado' : 'Copiar log'}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <h1 className="font-condensed text-[44px] leading-[1.05]">Ligue o seu celular</h1>
                <p className="mt-3 text-[16px] leading-6 text-text-secondary">
                  Os seus treinos aparecem aqui, em tela grande. Os dados vão direto do celular para
                  este computador e ficam só neste navegador.
                </p>
                <ol className="mt-7 space-y-5">
                  {STEPS.map(([title, sub], index) => (
                    <li key={title} className="flex gap-4">
                      <span className="flex size-8 flex-none items-center justify-center rounded-full bg-accent-tile text-[14px] font-semibold text-accent">
                        {index + 1}
                      </span>
                      <span>
                        <span className="block text-[16px] font-medium">{title}</span>
                        <span className="block text-[14px] text-text-muted">{sub}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
