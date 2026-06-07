import { MaterialCommunityIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNutri } from "@/components/nutri/nutri-context";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

type NavKey = "home" | "scan" | "history" | "profile";

type NavItem = {
    key: NavKey;
    label: string;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    route: string;
};

const items: NavItem[] = [
    { key: "home", label: "Home", icon: "view-dashboard", route: "/(tabs)" },
    { key: "scan", label: "Scan", icon: "camera-plus-outline", route: "/scan" },
    { key: "history", label: "History", icon: "history", route: "/history" },
    { key: "profile", label: "Profile", icon: "account-circle-outline", route: "/profile" },
];

function getActiveKey(pathname: string): NavKey {
    if (pathname.includes("/history")) {
        return "history";
    }
    if (
        pathname.includes("/profile") ||
        pathname.includes("/edit-profile")
    ) {
        return "profile";
    }
    if (
        pathname.includes("/scan") ||
        pathname.includes("/review") ||
        pathname.includes("/processing") ||
        pathname.includes("/result")
    ) {
        return "scan";
    }
    return "home";
}

export function AppBottomNav() {
    const router = useRouter();
    const pathname = usePathname();
    const { session, resetScanSession, setHistoryPreview } = useNutri();
    const activeKey = getActiveKey(pathname);
    const insets = useSafeAreaInsets();

    const goTo = (route: string, key: NavKey) => {
        if (key === "home" && !session) {
            router.replace("/login" as never);
            return;
        }

        if (key === "scan") {
            resetScanSession();
        } else {
            setHistoryPreview(false);
        }

        router.replace(route as never);
    };

    return (
        <View style={styles.container} pointerEvents="box-none">
            <View
                style={[
                    styles.navBar,
                    { paddingBottom: Math.max(10, insets.bottom) },
                ]}
            >
                {items.map((item) => {
                    const active = item.key === activeKey;
                    return (
                        <Pressable
                            key={item.key}
                            onPress={() => goTo(item.route, item.key)}
                            style={({ pressed }) => [
                                styles.navItem,
                                active && styles.navItemActive,
                                pressed && styles.navItemPressed,
                            ]}
                        >
                            <MaterialCommunityIcons
                                name={item.icon}
                                size={22}
                                color={active ? NutriColors.ink : NutriColors.muted}
                            />
                            <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "transparent",
    },
    navBar: {
        flexDirection: "row",
        backgroundColor: "#F7F8F3",
        borderTopWidth: 1,
        borderColor: "#DDE7D4",
        paddingHorizontal: 10,
        paddingTop: 8,
    },
    navItem: {
        flex: 1,
        paddingVertical: 10,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
    },
    navItemActive: {
        backgroundColor: "#EEF7F2",
    },
    navItemPressed: {
        opacity: 0.85,
    },
    navLabel: {
        fontFamily: NutriFonts.label,
        color: NutriColors.muted,
        fontSize: 10,
        letterSpacing: 0,
    },
    navLabelActive: {
        color: NutriColors.ink,
    },
});
