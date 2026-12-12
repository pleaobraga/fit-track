import { UserX } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import type { Pending } from './useLink';

/**
 * A phone that is not the one kept here read the code (mockup 286, Tela 1), or one with the name
 * of a phone already here (287, Tela 1). Nothing has left the phone yet.
 */
export function OtherPhoneDialog({ pending }: { pending: Pending }) {
  const [name, setName] = useState(pending.suggested);
  const phoneName = pending.phone.name.trim() || 'Celular';
  const title = pending.sameName
    ? `Este é outro ${phoneName}`
    : `Este não é o ${pending.currentName}`;
  const cancel = () => pending.answer({ go: false });
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && cancel()}
      title={title}
      width={640}
      closable={false}
    >
      <div className="mt-3 flex gap-5">
        <div className="flex size-14 flex-none items-center justify-center rounded-full bg-caution-tile text-caution">
          <UserX size={26} />
        </div>
        <div className="flex-1">
          {pending.sameName ? (
            <p className="text-[16px] leading-6 text-text-secondary">
              Tem o mesmo nome, mas não é o celular cujos dados estão aqui. Nada foi mandado ainda.
            </p>
          ) : (
            <p className="text-[16px] leading-6 text-text-secondary">
              Quem leu o código foi o <b className="font-semibold text-text">{phoneName}</b>, outro
              usuário. Nada foi mandado ainda.
            </p>
          )}
          <p className="mt-3 text-[14px] leading-5 text-text-muted">
            {pending.sameName
              ? 'Se guardar, os dados dele ficam separados, com outro nome neste computador. Pode deixar o nome sugerido ou mudar.'
              : `Se guardar, os dados dele ficam separados, e os do ${pending.currentName} não mudam. Você escolhe qual ver no alto da página.`}
          </p>
          {pending.sameName && (
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] text-text-muted">
                Nome neste computador
              </span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                className="h-12 w-full rounded-input border border-line-2 bg-surface-0 px-3.5 text-[16px] font-semibold text-text outline-none focus:border-accent"
              />
            </label>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <Button kind="line" onClick={cancel}>
              Cancelar
            </Button>
            <Button
              onClick={() =>
                pending.answer({
                  go: true,
                  name: pending.sameName ? name.trim() || pending.suggested : undefined,
                })
              }
            >
              Guardar como outro usuário
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
