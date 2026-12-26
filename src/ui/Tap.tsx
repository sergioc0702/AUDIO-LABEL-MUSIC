import { useRef, type ComponentProps } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { motionDuration, motionEasing } from '../theme/motion';
import {
  Animated,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TapProps = Omit<ComponentProps<typeof Pressable>, 'style'> & {
  pressedScale?: number;
  style?: StyleProp<ViewStyle>;
};

// Android's rectangular ripple can extend beyond a circular or illustrated
// control. Fade the actual content instead, without clipping its shadows.
const feedback = StyleSheet.create({ pressed: { opacity: 0.75 } });

function StaticTap({ style, ...props }: TapProps) {
  return (
    <Pressable
      {...props}
      style={({ pressed }) =>
        pressed && !props.android_ripple ? [style, feedback.pressed] : style
      }
    />
  );
}

export function Tap({ pressedScale = 1, ...props }: TapProps) {
  return pressedScale === 1 ? (
    <StaticTap {...props} />
  ) : (
    <ScalingTap {...props} pressedScale={pressedScale} />
  );
}

function ScalingTap({
  pressedScale,
  onPressIn,
  onPressOut,
  style,
  ...props
}: TapProps & { pressedScale: number }) {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const animateTo = (toValue: number) => {
    Animated.timing(scale, {
      toValue,
      duration: motionDuration.feedback,
      easing: motionEasing.enter,
      isInteraction: false,
      useNativeDriver: true,
    }).start();
  };

  if (reducedMotion) {
    return (
      <StaticTap
        {...props}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={style}
      />
    );
  }

  return (
    <AnimatedPressable
      {...props}
      onPressIn={event => {
        animateTo(pressedScale);
        onPressIn?.(event);
      }}
      onPressOut={event => {
        animateTo(1);
        onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}
