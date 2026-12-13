import { Laptop, Smartphone } from 'lucide-react';

import { AppIcon } from '../ui/AppIcon';

/**
 * Below the width of a 13-inch laptop (1024 px) the site shows only this: the big screens of the
 * site do not fit there, and on a phone the app itself is the way to see the data.
 */
export function SmallScreen() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5 px-8 py-12 text-center lg:hidden">
      <AppIcon size={64} />
      <h1 className="font-condensed text-[34px] leading-10">Use o app Fit-Track</h1>
      <p className="max-w-[420px] text-[16px] leading-6 text-text-secondary">
        Este site foi feito para telas de computador. Num celular, os seus treinos estão no próprio
        app.
      </p>
      <div className="flex flex-col gap-3 text-left text-[14.5px] text-text-muted">
        <span className="flex items-center gap-2.5">
          <Smartphone size={18} className="text-accent" /> No celular: abra o app Fit-Track.
        </span>
        <span className="flex items-center gap-2.5">
          <Laptop size={18} className="text-accent" /> No computador: a janela precisa ter pelo
          menos 1024 px de largura.
        </span>
      </div>
    </div>
  );
}
