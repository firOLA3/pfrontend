import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useAppPreferences } from '../../context/PreferencesContext';
import { hapticLight, hapticMedium, hapticSelect } from '../../utils/haptics.util';

type HapticKind = 'light' | 'medium' | 'select' | 'none';

interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
  haptic?: HapticKind;
}

/**
 * Tactile spring-scale button wrapper with subtle haptic feedback.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  children,
  style,
  pressedScale = 0.96,
  haptic = 'light',
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}) => {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn: PressableProps['onPressIn'] = (event) => {
    Animated.spring(scale, {
      toValue: pressedScale,
      useNativeDriver: true,
      speed: 36,
      bounciness: 4,
    }).start();
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps['onPressOut'] = (event) => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 7,
    }).start();
    onPressOut?.(event);
  };

  const handlePress: PressableProps['onPress'] = (event) => {
    if (haptic === 'light') hapticLight();
    else if (haptic === 'medium') hapticMedium();
    else if (haptic === 'select') hapticSelect();
    onPress?.(event);
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      disabled={disabled}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
};

interface FadeSlideInProps {
  children: React.ReactNode;
  delay?: number;
  offset?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth entrance reveal using native-driver opacity and translateY.
 */
export const FadeSlideIn: React.FC<FadeSlideInProps> = ({
  children,
  delay = 0,
  offset = 12,
  duration = 260,
  style,
}) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offset)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: duration + 40,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, duration, opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};

interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Pulsing placeholder block for fast perceived loading before first cache hydration.
 */
export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = '100%',
  height,
  borderRadius = 12,
  style,
}) => {
  const { themeColors } = useAppPreferences();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: themeColors.surfaceSecondary,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
};

export const SkeletonCardList: React.FC<{ count?: number; compact?: boolean }> = ({
  count = 4,
  compact = false,
}) => {
  const { themeColors } = useAppPreferences();
  return (
    <View style={skeletonStyles.stack}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            skeletonStyles.card,
            {
              backgroundColor: themeColors.surface,
              borderColor: themeColors.border,
            },
          ]}
        >
          <SkeletonBox width={compact ? 48 : 56} height={compact ? 48 : 56} borderRadius={14} />
          <View style={skeletonStyles.lines}>
            <SkeletonBox width="68%" height={15} borderRadius={8} />
            <SkeletonBox width="45%" height={12} borderRadius={6} />
          </View>
        </View>
      ))}
    </View>
  );
};

const skeletonStyles = StyleSheet.create({
  stack: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
});
