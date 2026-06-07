import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import React, { useEffect } from "react";

import { HapticTab } from "@/components/haptic-tab";
import { useNutri } from "@/components/nutri/nutri-context";
import { NutriColors } from "@/constants/nutri-theme";

export default function TabLayout() {
  const router = useRouter();
  const { isAuthReady, session } = useNutri();

  useEffect(() => {
    if (!isAuthReady) {
      return;
    }

    if (!session) {
      router.replace("/login" as never);
    }
  }, [isAuthReady, router, session]);

  return (
    <Tabs
      screenOptions={{
        animation: "fade",
        tabBarActiveTintColor: NutriColors.ink,
        tabBarInactiveTintColor: NutriColors.muted,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          display: "none",
        },
        tabBarLabelStyle: {
          fontSize: 12,
          letterSpacing: 0,
        },
        sceneStyle: {
          backgroundColor: "transparent",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="view-dashboard"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: "Scan",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="camera-plus-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="account-circle-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="flow/review"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="flow/processing"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="flow/result"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
