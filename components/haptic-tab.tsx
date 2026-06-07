import { BottomTabBarButtonProps } from "@react-navigation/bottom-tabs";
import { PlatformPressable } from "@react-navigation/elements";
import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export function HapticTab(props: BottomTabBarButtonProps) {
  const isSelected = Boolean(props.accessibilityState?.selected);
  const active = useSharedValue(isSelected ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    active.value = withTiming(isSelected ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [active, isSelected]);

  const animatedWrap = useAnimatedStyle(() => {
    const scale = 1 - pressed.value * 0.03 + active.value * 0.02;
    const translateY = active.value * -2;
    return {
      transform: [{ scale }, { translateY }],
    };
  });

  return (
    <Animated.View style={[styles.wrap, animatedWrap]}>
      <PlatformPressable
        {...props}
        style={[styles.pressable, props.style]}
        onPressIn={(ev) => {
          pressed.value = withTiming(1, { duration: 100 });
          if (process.env.EXPO_OS === "ios") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
          props.onPressIn?.(ev);
        }}
        onPressOut={(ev) => {
          pressed.value = withTiming(0, { duration: 150 });
          props.onPressOut?.(ev);
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    marginHorizontal: 1,
  },
  pressable: {
    flex: 1,
  },
});
