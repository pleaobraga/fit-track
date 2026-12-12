import { useEffect, useState } from 'react';

import { formatTime } from '@/domain/dates';

import type { LinkState } from '../link/receiver';

import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { LinkVisual } from './LinkVisual';
import { OtherPhoneDialog } from './OtherPhoneDialog';
import { failText } from './linkTexts';
import { useLink } from './useLink';
import { receivedText } from './format';
import { useData } from './DataProvider';

/**
 * "Atualizar" and "Ligar outro celular" (mockups 283 Tela 1 and 286): the QR over the page; once a
 * phone reads it the card says "Recebendo" and the dialog closes by itself. The data on the screen
 * stay until the new copy arrives.
 */
export function UpdateDialog({
  title,
  onClose,
  onKept,
}: {
  title: string;
  onClose: () => void;
  onKept: (userId: string, wasNew: boolean) => void;
}) {
  const data = useData();
  const [before] = useState(() => new Set(data.users.map((user) => user.id)));
  const { state, link, doneAt, pending, retry, log } = useLink((userId) =>
    onKept(userId, !before.has(userId)),
  );
  const [copiedIn, setCopiedIn] = useState<LinkState | null>(null);
  const copied = copiedIn === state;
  useEffect(() => {
    if (state.step === 'done') {
      const timer = setTimeout(onClose, 900);
      return () => clearTimeout(timer);
    }
    if (state.step === 'failed' && state.reason === 'cancelled') onClose();
    return undefined;
  }, [state, onClose]);

  const current = data.current;
  return (
    <>
      <Dialog open={!pending} onOpenChange={(open) => !open && onClose()} title={title} width={600}>
        <div className="mt-5 flex items-center gap-7">
          <LinkVisual
            state={state}
            link={link}
            size={200}
            receivedAt={doneAt ? `hoje às ${formatTime(doneAt)}` : undefined}
          />
          <div className="flex-1 text-[15px] leading-6 text-text-secondary">
            {state.step === 'failed' ? (
              <>
                <p>{failText(state.reason)}</p>
                <div className="mt-4 flex gap-3">
                  <Button onClick={retry}>Tentar de novo</Button>
                  <Button
                    kind="line"
                    onClick={() =>
                      void navigator.clipboard.writeText(log()).then(() => setCopiedIn(state))
                    }
                  >
                    {copied ? 'Log copiado' : 'Copiar log'}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p>
                  Aponte a câmera do celular para o código, ou use{' '}
                  <b className="font-semibold text-text">Configurações › Ligar ao computador</b>.
                </p>
                {current && (
                  <p className="mt-3 text-[14px] text-text-muted">
                    Os dados de {receivedText(current.receivedAt)} continuam aqui até a cópia nova
                    chegar.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </Dialog>
      {pending && <OtherPhoneDialog pending={pending} />}
    </>
  );
}
