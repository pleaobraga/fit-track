import { useEffect, useState } from 'react';
import { Dimensions, Keyboard } from 'react-native';

/**
 * The height of the keyboard while it is open, 0 otherwise. The app draws edge to edge on
 * Android, so the system does not shrink the window for the keyboard; screens do it themselves.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return height;
}

/**
 * Where the keyboard starts, in window coordinates, while it is open; `null` otherwise. For a
 * screen that brings a field above the keyboard.
 */
export function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      const { screenY, height } = event.endCoordinates;
      setTop(screenY ?? Dimensions.get('window').height - height);
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTop(null));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return top;
}
