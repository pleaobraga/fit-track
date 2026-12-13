import iconUrl from '../../../assets/icon-src/icone.svg?url';

import { cn } from './cn';

/** The app's icon, from the same source the app's icon is made of. */
export function AppIcon({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <img
      src={iconUrl}
      width={size}
      height={size}
      alt=""
      className={cn('rounded-[22%]', className)}
      draggable={false}
    />
  );
}
