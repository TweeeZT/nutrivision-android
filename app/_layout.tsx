import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { router, Stack, usePathname } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import "react-native-reanimated";

import { AppBottomNav } from "@/components/nutri/app-bottom-nav";
import { NutriProvider, useNutri } from "@/components/nutri/nutri-context";
import { NutriColors } from "@/constants/nutri-theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

WebBrowser.maybeCompleteAuthSession();

export const unstable_settings = {
  anchor: "(tabs)",
};

// Separate component to use NutriProvider context
function RootLayoutInner() {
  const colorScheme = useColorScheme();
  const { isAuthReady, session } = useNutri();
  const pathname = usePathname();

  useEffect(() => {
    if (!isAuthReady || session) {
      return;
    }

    if (pathname === "/" || pathname === "/login") {
      return;
    }

    router.replace("/login" as never);
  }, [isAuthReady, pathname, session]);

  // Show AppBottomNav only when authenticated
  const showBottomNav = isAuthReady && !!session;

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade_from_bottom",
          gestureEnabled: true,
          contentStyle: { backgroundColor: NutriColors.background },
        }}
      >
        <Stack.Screen
          name="index"
          options={{ animation: "none" }}
        />
        <Stack.Screen
          name="login"
          options={{ animation: "none" }}
        />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="review" />
        <Stack.Screen name="processing" />
        <Stack.Screen name="result" />
        <Stack.Screen
          name="edit-profile"
          options={{
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
        <Stack.Screen
          name="modal"
          options={{
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
      </Stack>
      {showBottomNav && <AppBottomNav />}
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <NutriProvider>
      <RootLayoutInner />
    </NutriProvider>
  );
}
