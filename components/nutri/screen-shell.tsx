import React from "react";
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

type ScreenShellProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  stickyFooter?: React.ReactNode;
};

export function ScreenShell({
  title,
  subtitle,
  children,
  stickyFooter,
}: ScreenShellProps) {
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInUp.duration(550)}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(130).duration(650)}
          style={styles.contentBlock}
        >
          {children}
        </Animated.View>
      </ScrollView>
      {stickyFooter ? <View style={styles.footer}>{stickyFooter}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: NutriColors.background,
  },
  scrollContent: {
    paddingTop: 24,
    paddingHorizontal: 18,
    paddingBottom: 120,
    gap: 14,
  },
  title: {
    fontFamily: NutriFonts.title,
    fontSize: 34,
    color: "#F7F5E8",
    letterSpacing: 0,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 6,
    fontFamily: NutriFonts.body,
    color: "#D9E5DE",
    fontSize: 15,
    lineHeight: 22,
  },
  contentBlock: {
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
    gap: 12,
    borderWidth: 0,
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 18,
    right: 18,
  },
});
