import { StyleSheet } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';

import type { ChartMark } from '@/domain/analysis/evolution';

/** react-native-svg hands a colour to the native side as an ARGB number; this is that number. */
export function paint(hex: string): { type: 0; payload: number } {
  return { type: 0, payload: (0xff000000 | Number.parseInt(hex.slice(1), 16)) >>> 0 };
}

/** Marks of consecutive days of November from the 19th: the 8th is "26/11: 75 kg" for 75. */
export function marksOf(values: number[], hollow: number[] = []): ChartMark[] {
  return values.map((value, index) => {
    const label = `${19 + index}/11: ${value} kg`;
    return {
      value,
      hollow: hollow.includes(index),
      label,
      spoken: hollow.includes(index) ? `${label}, feito em 3º, fora da posição de sempre` : label,
    };
  });
}

/** The text an svg `Text` of the screen draws (the test renderer exposes it as its span's content). */
export function svgText(testID: string): string | undefined {
  const text = screen.getByTestId(testID);
  const span = text.children[0];
  return typeof span === 'object' ? (span.props as { content?: string }).content : undefined;
}

/** What the container reports once the phone has laid it out. */
export async function layOut(testID: string, width: number): Promise<void> {
  await fireEvent(screen.getByTestId(testID), 'layout', {
    nativeEvent: { layout: { width, height: 0 } },
  });
}

/** The numbers the drawing holds in a prop, read from the host element. */
export function numberProp(testID: string, name: string): number {
  const value = (screen.getByTestId(testID).props as Record<string, unknown>)[name];
  if (typeof value !== 'number')
    throw new Error(`${testID}.${name} is not a number: ${String(value)}`);
  return value;
}

/** Any prop of a drawn element. */
export function propOf(testID: string, name: string): unknown {
  return (screen.getByTestId(testID).props as Record<string, unknown>)[name];
}

/** The style of an element as one flat object (a `Pressable`'s is a plain object here). */
export function flatStyle(testID: string): Record<string, unknown> {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<string, unknown>;
}
