import { Redirect } from "expo-router";
import { SafeAreaView, StyleSheet, Text, View } from "react-native";

import { useNutri } from "@/components/nutri/nutri-context";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

export default function IndexScreen() {
    const { isAuthReady, session } = useNutri();

    if (!isAuthReady) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centerContent}>
                    <Text style={styles.loadingText}>Menyiapkan NutriVision...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return <Redirect href={(session ? "/(tabs)" : "/login") as never} />;
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: NutriColors.background,
    },
    centerContent: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 24,
    },
    loadingText: {
        fontFamily: NutriFonts.body,
        color: "#D9E5DE",
        fontSize: 16,
        textAlign: "center",
    },
});
