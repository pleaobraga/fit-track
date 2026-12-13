import {
  CalendarDays,
  ChartColumnBig,
  Check,
  ChevronDown,
  ClipboardList,
  Dumbbell,
  HeartPulse,
  ListChecks,
  MapPin,
  Ellipsis,
  House,
  Pencil,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { hasAnyGarminData } from '@/db/repositories/garminQueries';
import { NavLink } from 'react-router';

import { AppIcon } from '../ui/AppIcon';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Dialog } from '../ui/Dialog';
import { Menu, MenuItem, MenuNote, MenuSeparator } from '../ui/Menu';
import { SITE_VERSION, versionText } from '../version';
import { useData } from './DataProvider';
import { receivedText } from './format';
import { UpdateDialog } from './UpdateDialog';

function NavItem({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(
          'relative flex h-12 items-center gap-3 rounded-[12px] px-4 text-[16px] font-medium text-text-secondary hover:bg-surface-1',
          isActive &&
            'bg-surface-2 text-text before:absolute before:top-2.5 before:bottom-2.5 before:-left-1 before:w-[3px] before:rounded-full before:bg-accent',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}

const iconButton =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[12px] border border-line-2 px-3 text-[15px] font-semibold whitespace-nowrap hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent';

/** The user on the screen, the date of their data, "Atualizar" and "•••" (mockups 284 option 1, 286, 287). */
function DataCluster({
  onUpdate,
  onLinkOther,
  onRename,
  onRemove,
}: {
  onUpdate: () => void;
  onLinkOther: () => void;
  onRename: () => void;
  onRemove: () => void;
}) {
  const { users, current, choose } = useData();
  if (!current) return null;
  return (
    <div className="flex items-center gap-2.5">
      <Menu
        align="end"
        width={300}
        trigger={
          <button
            type="button"
            className={cn(iconButton, 'text-text')}
            aria-label={`Usuário: ${current.name}`}
          >
            <Smartphone size={17} className="text-accent" />
            {current.name}
            <ChevronDown size={17} className="text-text-muted" />
          </button>
        }
      >
        {users.map((user) => (
          <MenuItem
            key={user.id}
            icon={
              <Smartphone
                size={18}
                className={user.id === current.id ? 'text-accent' : 'text-text-muted'}
              />
            }
            label={user.name}
            sub={`dados de ${receivedText(user.receivedAt)}`}
            checked={user.id === current.id}
            onSelect={() => void choose(user.id)}
          />
        ))}
        <MenuSeparator />
        <MenuItem
          icon={<Plus size={18} className="text-accent" />}
          label="Ligar outro celular"
          accent
          onSelect={onLinkOther}
        />
      </Menu>
      <span className="text-[14px] whitespace-nowrap text-text-muted">
        dados de{' '}
        <b className="font-semibold text-text-secondary">{receivedText(current.receivedAt)}</b>
      </span>
      <button type="button" className={cn(iconButton, 'text-accent')} onClick={onUpdate}>
        <RefreshCw size={17} />
        Atualizar
      </button>
      <Menu
        width={330}
        trigger={
          <button
            type="button"
            className={cn(iconButton, 'px-0 text-text-secondary')}
            aria-label="Mais opções"
          >
            <Ellipsis size={20} />
          </button>
        }
      >
        <MenuItem
          icon={<Pencil size={17} className="text-text-secondary" />}
          label="Renomear"
          sub="só neste computador"
          onSelect={onRename}
        />
        <MenuSeparator />
        <MenuItem
          icon={<Trash2 size={17} className="text-danger" />}
          label={`Apagar os dados do ${current.name}`}
          sub="só deste computador"
          danger
          onSelect={onRemove}
        />
        <MenuNote>{versionText(SITE_VERSION)}</MenuNote>
      </Menu>
    </div>
  );
}

type Overlay = 'update' | 'other' | 'rename' | 'remove' | null;

/** The pages with data: the side bar and, on each page, the title row with the data of the phone. */
export function Shell({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const data = useData();
  const watch = useMemo(() => (data.db ? hasAnyGarminData(data.db) : false), [data.db]);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [name, setName] = useState('');
  const close = useCallback(() => setOverlay(null), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  const current = data.current;

  const kept = useCallback(
    (userId: string, wasNew: boolean) => {
      const previous = current?.name;
      const user = data.users.find((item) => item.id === userId);
      if (wasNew && previous) {
        void data.store.getUser(userId).then((row) => {
          if (row)
            setToast(`Dados do ${row.name} guardados à parte. Os do ${previous} continuam aqui.`);
        });
      } else if (user) {
        setToast(null);
      }
    },
    [current, data],
  );

  return (
    <div className="flex h-full">
      <aside className="flex w-[200px] flex-none xl:w-[232px] flex-col border-r border-line-1 px-5 py-6">
        <div className="mb-7 flex items-center gap-3 px-1">
          <AppIcon size={44} />
          <span className="font-condensed text-[26px]">Fit-Track</span>
        </div>
        <nav className="flex flex-col gap-2">
          <NavItem to="/" icon={<House size={20} />} label="Início" />
          <NavItem to="/treinos" icon={<Dumbbell size={20} />} label="Treinos" />
          <NavItem to="/analises" icon={<ChartColumnBig size={20} />} label="Análises" />
          <NavItem to="/calendario" icon={<CalendarDays size={20} />} label="Calendário" />
          {watch && <NavItem to="/saude" icon={<HeartPulse size={20} />} label="Saúde" />}
          <span className="mt-3 mb-1 px-3 text-[11.5px] font-semibold tracking-[0.14em] text-text-faint uppercase">
            Cadastros
          </span>
          <NavItem to="/fichas" icon={<ClipboardList size={20} />} label="Fichas" />
          <NavItem to="/exercicios" icon={<ListChecks size={20} />} label="Exercícios" />
          <NavItem to="/locais" icon={<MapPin size={20} />} label="Locais" />
        </nav>
      </aside>
      <main className="relative flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1180px] px-6 py-8 xl:px-10">
          <div className="mb-6 flex items-center justify-between gap-6">
            <h1 className="font-condensed text-[44px] leading-none">{title}</h1>
            <DataCluster
              onUpdate={() => setOverlay('update')}
              onLinkOther={() => setOverlay('other')}
              onRename={() => {
                setName(current?.name ?? '');
                setOverlay('rename');
              }}
              onRemove={() => setOverlay('remove')}
            />
          </div>
          {aside}
          {children}
        </div>
        {toast && (
          <div
            role="status"
            className="fixed bottom-7 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-[14px] border border-info-line bg-info-surface px-5 py-3 text-[15px] shadow-2xl"
          >
            <Check size={17} className="text-info" />
            {toast}
          </div>
        )}
      </main>
      {(overlay === 'update' || overlay === 'other') && (
        <UpdateDialog
          title={overlay === 'update' ? 'Atualizar os dados' : 'Ligar outro celular'}
          onClose={close}
          onKept={kept}
        />
      )}
      {overlay === 'rename' && current && (
        <Dialog
          open
          onOpenChange={(open) => !open && close()}
          title="Renomear"
          description="O nome vale só neste computador. No celular nada muda."
          width={480}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim()) void data.rename(current.id, name).then(close);
            }}
          >
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] text-text-muted">Nome</span>
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                className="h-12 w-full rounded-input border border-accent bg-surface-0 px-3.5 text-[16px] font-semibold text-text outline-none"
              />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <Button kind="line" onClick={close}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!name.trim()}>
                Salvar
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {overlay === 'remove' && current && (
        <Dialog
          open
          onOpenChange={(open) => !open && close()}
          title={`Apagar os dados do ${current.name}?`}
          description="Os treinos dele saem deste navegador. No celular nada muda. Para ver de novo, é só ligar o celular pelo QR."
          width={520}
          closable
        >
          <div className="mt-6 flex justify-end gap-3">
            <Button kind="line" onClick={close}>
              Cancelar
            </Button>
            <Button kind="danger" onClick={() => void data.remove(current.id).then(close)}>
              Apagar
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
