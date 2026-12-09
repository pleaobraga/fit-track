import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import type { TitleParts } from '@/domain/workouts/titles';

import { FullTextSheet } from './FullTextSheet';

/** A text that a screen draws cut, as the sheet shows it whole (mockup 223). */
export type FullText =
  | { kind: 'exercise'; name: string; group?: string }
  | { kind: 'routine'; parts: TitleParts }
  | { kind: 'place'; name: string }
  | { kind: 'group'; name: string }
  | { kind: 'setting'; name: string; value?: string };

const FullTextContext = createContext<((text: FullText) => void) | null>(null);

const nothing = () => {};

/** Holds the one sheet of the whole text that every screen opens. */
export function FullTextProvider({ children }: { children: ReactNode }): ReactElement {
  const [text, setText] = useState<FullText | null>(null);
  const close = useCallback(() => setText(null), []);
  return (
    <FullTextContext.Provider value={setText}>
      {children}
      <FullTextSheet text={text} onClose={close} />
    </FullTextContext.Provider>
  );
}

/** Opens the sheet with the whole text. Outside a provider it does nothing. */
export function useFullText(): (text: FullText) => void {
  return useContext(FullTextContext) ?? nothing;
}
