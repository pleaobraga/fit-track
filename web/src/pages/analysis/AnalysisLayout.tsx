import { Calculator, ChartColumnBig, ClipboardList, Dumbbell, PersonStanding } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

import { Shell } from '../../app/Shell';
import { usePeriod } from '../../app/usePeriod';
import { cn } from '../../ui/cn';
import { PeriodBar } from '../../ui/PeriodBar';

const TABS = [
  { to: '/analises', label: 'Resumo', icon: ChartColumnBig, end: true },
  { to: '/analises/exercicios', label: 'Exercícios', icon: Dumbbell },
  { to: '/analises/grupos', label: 'Grupos musculares', icon: PersonStanding },
  { to: '/analises/fichas', label: 'Fichas', icon: ClipboardList },
  { to: '/analises/simulador', label: 'Simulador', icon: Calculator },
];

/** Análises: the tabs, the period (except on the simulator) and the page. */
export function AnalysisLayout({
  children,
  period = true,
}: {
  children: ReactNode;
  period?: boolean;
}) {
  const { withPeriod } = usePeriod();
  return (
    <Shell title="Análises">
      <nav aria-label="Análises" className="mb-5 flex flex-wrap gap-2 border-b border-line-1 pb-4">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={withPeriod(to)}
            end={end}
            className={({ isActive }) =>
              cn(
                'inline-flex h-11 items-center gap-2 rounded-[12px] border px-4 text-[15px] font-semibold',
                isActive
                  ? 'border-accent bg-accent-tile text-accent'
                  : 'border-line-1 bg-surface-0 text-text-secondary hover:bg-surface-2',
              )
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>
      {period && <PeriodBar />}
      {children}
    </Shell>
  );
}
