import { ChevronRight, Clock } from 'lucide-react';
import { Link } from 'react-router';

import type { HistoryItem } from '@/db/repositories/workoutQueries';
import { formatWork } from '@/domain/analysis/work';
import { shortWeekday } from '@/domain/planning/calendar';

import { minutesText } from '../app/format';
import { cn } from '../ui/cn';
import { Tag } from '../ui/Tag';

/** The day box of a workout: "9" over "QUA". */
export function DayBox({ date }: { date: string }) {
  return (
    <span className="flex h-11 w-11 flex-none flex-col items-center justify-center rounded-[10px] border border-line-2">
      <span className="font-condensed text-[19px] leading-none">{Number(date.slice(8, 10))}</span>
      <span className="text-[10px] tracking-wide text-text-muted uppercase">
        {shortWeekday(date)}
      </span>
    </span>
  );
}

/** A workout of a list: day, routine and variation, time and work (mockups 281 and 282). */
export function WorkoutRow({
  item,
  selected,
  compact,
}: {
  item: HistoryItem;
  selected?: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      to={`/treinos/${item.id}`}
      className={cn(
        'relative flex min-h-14 items-center gap-4 px-4 py-2.5 hover:bg-surface-2',
        selected &&
          'bg-surface-2 before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent',
      )}
      aria-current={selected ? 'page' : undefined}
    >
      <DayBox date={item.date} />
      <span className={cn('flex min-w-0 flex-1', compact ? 'flex-col' : 'items-center gap-4')}>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[16px] font-semibold">{item.titleParts.name}</span>
          {item.titleParts.variation && !compact && <Tag>{item.titleParts.variation}</Tag>}
        </span>
        <span
          className={cn(
            'flex items-center gap-1.5 text-[14px] text-text-muted',
            compact ? 'min-w-0' : 'flex-none',
          )}
        >
          <Clock size={14} className="flex-none" />
          <span className="whitespace-nowrap">
            {item.timesKnown ? minutesText(item.durationMs) : 'sem horário'}
          </span>
          {item.titleParts.variation && compact && (
            <Tag className="ml-1 min-w-0 flex-initial">{item.titleParts.variation}</Tag>
          )}
          {item.status === 'incomplete' && !compact && (
            <span className="ml-2 whitespace-nowrap text-caution">não concluído</span>
          )}
        </span>
      </span>
      <span className="font-condensed text-[20px] whitespace-nowrap">{formatWork(item.work)}</span>
      {!compact && (
        <>
          <span className="text-[13px] text-text-muted">trabalho</span>
          <ChevronRight size={18} className="text-text-faint" />
        </>
      )}
    </Link>
  );
}
