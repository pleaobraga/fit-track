import { useState, type ReactNode } from 'react';
import { Animated, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

/** Dragged at least this far (pt), the toast is let go of and slides out. */
const DISMISS_DISTANCE = 96;
/** A flick at least this fast (pt/s) dismisses the toast however short the drag. */
const DISMISS_VELOCITY = 800;
const SLIDE_OUT_MS = 180;

type Props = { onDismiss: () => void; children: ReactNode };

/** Lets a finger drag its children sideways; past the threshold they slide out and `onDismiss` runs. */
export function SwipeToDismiss({ onDismiss, children }: Props) {
  const { width } = useWindowDimensions();
  const [translateX] = useState(() => new Animated.Value(0));
  const opacity = translateX.interpolate({
    inputRange: [-width, 0, width],
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });

  const gesture = usePanGesture({
    testID: 'toast-swipe',
    activeOffsetX: [-10, 10],
    failOffsetY: [-12, 12],
    runOnJS: true,
    onUpdate: (event) => {
      translateX.setValue(event.translationX);
    },
    onDeactivate: (event) => {
      const { translationX, velocityX } = event;
      const dismissed =
        !event.canceled &&
        (Math.abs(translationX) >= DISMISS_DISTANCE || Math.abs(velocityX) >= DISMISS_VELOCITY);
      if (!dismissed) {
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        return;
      }
      // Out through the side it was dragged to; a flick counts by its own direction.
      const direction = (translationX !== 0 ? translationX : velocityX) < 0 ? -1 : 1;
      Animated.timing(translateX, {
        toValue: direction * width,
        duration: SLIDE_OUT_MS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onDismiss();
      });
    },
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={{ opacity, transform: [{ translateX }] }}>{children}</Animated.View>
    </GestureDetector>
  );
}
