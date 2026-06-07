import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "solid" | "outline";
  disabled?: boolean;
};

export function PrimaryButton({
  label,
  onPress,
  variant = "solid",
  disabled = false,
}: PrimaryButtonProps) {
  const isOutline = variant === "outline";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        isOutline ? styles.outline : styles.solid,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.text,
          isOutline && styles.textOutline,
          disabled && styles.textDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  solid: {
    backgroundColor: NutriColors.accent,
    borderColor: NutriColors.accent,
  },
  outline: {
    backgroundColor: "#FFFFFF",
    borderColor: NutriColors.line,
  },
  disabled: {
    backgroundColor: "#D6DCDC",
    borderColor: "#C1CACA",
  },
  text: {
    fontFamily: NutriFonts.label,
    color: "#FFFFFF",
    letterSpacing: 0,
    fontSize: 13,
  },
  textOutline: {
    color: NutriColors.ink,
  },
  textDisabled: {
    color: "#6B7476",
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
