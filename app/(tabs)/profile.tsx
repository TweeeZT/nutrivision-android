import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import {
    useNutri,
} from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

export default function ProfileScreen() {
    const router = useRouter();
    const {
        session,
        isAuthReady,
        signOut,
    } = useNutri();

    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        if (!isAuthReady) {
            return;
        }

        if (!session) {
            router.replace("/login" as never);
        }
    }, [isAuthReady, router, session]);

    const onLogout = async () => {
        try {
            setNotice(null);
            await signOut();
        } catch (error) {
            setNotice(error instanceof Error ? error.message : "Gagal keluar.");
        }
    };

    const screenSubtitle = session ? "Kustomisasi Profile Anda Disini" : "";

    return (
        <ScreenShell title="Profile" subtitle={screenSubtitle}>
            {!isAuthReady ? (
                <View style={styles.heroCard}>
                    <Text style={styles.heroTitle}>Menyiapkan Supabase</Text>
                    <Text style={styles.heroText}>
                        Sebentar lagi status login dan profil cloud akan tersedia.
                    </Text>
                </View>
            ) : null}

            {notice ? (
                <View style={styles.noticeCard}>
                    <Text style={styles.noticeText}>{notice}</Text>
                </View>
            ) : null}

            {!session ? (
                <View style={styles.heroCard}>
                    <Text style={styles.heroTag}>Akses Akun</Text>
                    <Text style={styles.heroTitle}>Silakan login dari halaman awal</Text>
                    <Text style={styles.heroText}>
                        Landing page sekarang jadi gerbang masuk utama. Setelah login,
                        Anda akan otomatis masuk ke home app.
                    </Text>
                    <PrimaryButton label="Buka Login" onPress={() => router.replace("/login" as never)} />
                </View>
            ) : null}

            {session ? (
                <>
                    <View style={styles.summaryCard}>
                        <Text style={styles.summaryLabel}>Nama</Text>
                        <Text style={styles.summaryName}>
                            {session.user.user_metadata?.full_name?.toString() || session.user.email}
                        </Text>
                        <Text style={styles.summaryEmail}>{session.user.email}</Text>
                    </View>

                    <PrimaryButton
                        label="Edit Profile"
                        onPress={() => router.push("/edit-profile")}
                    />
                    <PrimaryButton
                        label="Logout"
                        onPress={onLogout}
                        variant="outline"
                    />
                </>
            ) : null}
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    heroCard: {
        backgroundColor: "#1F3C35",
        borderRadius: 16,
        padding: 14,
        gap: 6,
    },
    heroTag: {
        fontFamily: NutriFonts.label,
        color: "#BCD5CB",
        fontSize: 10,
        letterSpacing: 0,
    },
    heroTitle: {
        fontFamily: NutriFonts.title,
        color: "#F2F7F0",
        fontSize: 24,
    },
    heroText: {
        fontFamily: NutriFonts.body,
        color: "#D4E6DC",
        fontSize: 13,
        lineHeight: 20,
    },
    noticeCard: {
        backgroundColor: "#EEF7F2",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#CFE6D9",
        padding: 12,
    },
    noticeText: {
        fontFamily: NutriFonts.body,
        color: "#35584D",
        fontSize: 13,
        lineHeight: 20,
    },
    sectionTitle: {
        fontFamily: NutriFonts.title,
        color: NutriColors.ink,
        fontSize: 20,
    },
    summaryCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: NutriColors.line,
        padding: 14,
        alignItems: "center",
        gap: 4,
    },
    summaryLabel: {
        fontFamily: NutriFonts.label,
        color: NutriColors.muted,
        fontSize: 11,
        letterSpacing: 0,
    },
    summaryName: {
        fontFamily: NutriFonts.title,
        color: NutriColors.ink,
        fontSize: 20,
        textAlign: "center",
    },
    summaryEmail: {
        fontFamily: NutriFonts.body,
        color: "#5E706B",
        fontSize: 13,
        textAlign: "center",
    },
});
