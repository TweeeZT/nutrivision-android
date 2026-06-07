import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    KeyboardAvoidingView,
    Image,
    Platform,
    Pressable,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { useNutri } from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

type AuthMode = "login" | "signup";

function formatAuthError(error: unknown): string {
    const message = error instanceof Error ? error.message : "Terjadi kesalahan saat autentikasi.";
    const normalized = message.toLowerCase();

    if (normalized.includes("email not confirmed") || normalized.includes("not confirmed")) {
        return "Email belum dikonfirmasi. Cek inbox atau spam, lalu klik link verifikasi sebelum login.";
    }

    if (normalized.includes("invalid login credentials")) {
        return "Email atau password salah.";
    }

    if (normalized.includes("user already registered") || normalized.includes("already registered")) {
        return "Email sudah terdaftar. Silakan masuk atau gunakan reset password.";
    }

    return message;
}

export default function LoginScreen() {
    const router = useRouter();
    const { isAuthReady, isAuthBusy, session, signIn, signUp } = useNutri();

    const [mode, setMode] = useState<AuthMode>("login");
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [passwordVisible, setPasswordVisible] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [localBusy, setLocalBusy] = useState(false);

    useEffect(() => {
        if (isAuthReady && session) {
            router.replace("/(tabs)");
        }
    }, [isAuthReady, session, router]);

    if (!isAuthReady) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centerContent}>
                    <Text style={styles.loadingText}>Menyiapkan NutriVision...</Text>
                </View>
            </SafeAreaView>
        );
    }

    const busy = isAuthBusy || localBusy;

    const handleSubmit = async () => {
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedPassword = password.trim();

        if (!normalizedEmail || !normalizedPassword) {
            setNotice("Email dan password wajib diisi.");
            return;
        }

        if (!normalizedEmail.includes("@")) {
            setNotice("Email harus mengandung tanda @.");
            return;
        }

        if (normalizedPassword.length < 8) {
            setNotice("Password minimal 8 karakter.");
            return;
        }

        if (!/[A-Za-z]/.test(normalizedPassword) || !/[0-9]/.test(normalizedPassword)) {
            setNotice("Password harus berisi huruf dan angka.");
            return;
        }

        try {
            setLocalBusy(true);
            setNotice(null);

            if (mode === "signup") {
                const normalizedFullName = fullName.trim();
                if (!normalizedFullName) {
                    setNotice("Nama lengkap wajib diisi saat sign up.");
                    return;
                }

                await signUp(
                    normalizedEmail,
                    normalizedPassword,
                    normalizedFullName,
                );

                setNotice("Akun dibuat. Cek email untuk konfirmasi sebelum login.");
                setMode("login");
                return;
            }

            const nextSession = await signIn(normalizedEmail, normalizedPassword);
            if (nextSession) {
                router.replace("/(tabs)");
                return;
            }

            setNotice("Login gagal. Coba cek email atau password.");
        } catch (error) {
            setNotice(formatAuthError(error));
        } finally {
            setLocalBusy(false);
        }
    };

    const toggleMode = () => {
        setNotice(null);
        setMode((prev) => (prev === "login" ? "signup" : "login"));
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <Animated.View entering={FadeInUp.duration(450)} style={styles.headerWrap}>
                        <View style={styles.iconBadge}>
                            <Image
                                source={require("../assets/images/splash-icon.png")}
                                style={styles.logoMark}
                                resizeMode="contain"
                            />
                        </View>
                        <Text style={styles.title}>NutriVision</Text>
                        <Text style={styles.subtitle}>
                            Scan label makanan untuk analisis nutrisi dan rekomendasi yang lebih personal.
                        </Text>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(80).duration(450)} style={styles.card}>
                        <Text style={styles.modeTitle}>
                            {mode === "login" ? "Masuk ke akun Anda" : "Buat akun baru"}
                        </Text>

                        {mode === "signup" ? (
                            <View style={styles.fieldGroup}>
                                <Text style={styles.label}>Nama Lengkap</Text>
                                <TextInput
                                    style={styles.input}
                                    value={fullName}
                                    onChangeText={setFullName}
                                    placeholder="Nama lengkap"
                                    placeholderTextColor={stylesVars.inputPlaceholder}
                                    autoCapitalize="words"
                                    editable={!busy}
                                />
                            </View>
                        ) : null}

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Email</Text>
                            <TextInput
                                style={styles.input}
                                value={email}
                                onChangeText={setEmail}
                                placeholder="nama@email.com"
                                placeholderTextColor={stylesVars.inputPlaceholder}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                editable={!busy}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Password</Text>
                            <View style={styles.passwordInputWrap}>
                                <TextInput
                                    style={styles.passwordInput}
                                    value={password}
                                    onChangeText={setPassword}
                                    placeholder="Minimal 8 karakter, huruf + angka"
                                    placeholderTextColor={stylesVars.inputPlaceholder}
                                    secureTextEntry={!passwordVisible}
                                    autoCapitalize="none"
                                    editable={!busy}
                                />
                                <Pressable
                                    onPress={() => setPasswordVisible((current) => !current)}
                                    disabled={busy}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                        passwordVisible
                                            ? "Sembunyikan password"
                                            : "Tampilkan password"
                                    }
                                    style={({ pressed }) => [
                                        styles.passwordToggle,
                                        pressed && styles.passwordTogglePressed,
                                        busy && styles.passwordToggleDisabled,
                                    ]}
                                >
                                    <MaterialCommunityIcons
                                        name={passwordVisible ? "eye-off-outline" : "eye-outline"}
                                        size={22}
                                        color={NutriColors.muted}
                                    />
                                </Pressable>
                            </View>
                        </View>

                        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

                        <View style={styles.actions}>
                            <PrimaryButton
                                label={busy ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar"}
                                onPress={handleSubmit}
                                disabled={busy}
                            />
                        </View>

                        <Pressable onPress={toggleMode} disabled={busy} style={styles.switchModeButton}>
                            <Text style={styles.switchModeText}>
                                {mode === "login"
                                    ? "Belum punya akun? Daftar"
                                    : "Sudah punya akun? Masuk"}
                            </Text>
                        </Pressable>
                    </Animated.View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const stylesVars = {
    inputPlaceholder: "#8E9F96",
};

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
    scrollContent: {
        flexGrow: 1,
        justifyContent: "center",
        paddingHorizontal: 20,
        paddingVertical: 28,
        gap: 16,
    },
    headerWrap: {
        alignItems: "center",
        gap: 8,
    },
    iconBadge: {
        width: 74,
        height: 74,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F6F8F1",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.72)",
    },
    logoMark: {
        width: 64,
        height: 64,
    },
    title: {
        fontFamily: NutriFonts.title,
        color: "#EAF5EF",
        fontSize: 32,
        fontWeight: "700",
    },
    subtitle: {
        fontFamily: NutriFonts.body,
        color: "#BFD0C9",
        fontSize: 14,
        textAlign: "center",
        lineHeight: 20,
        maxWidth: 360,
    },
    card: {
        backgroundColor: NutriColors.surface,
        borderRadius: 20,
        padding: 18,
        gap: 12,
        borderWidth: 1,
        borderColor: "#DAE5DB",
    },
    modeTitle: {
        fontFamily: NutriFonts.label,
        color: NutriColors.ink,
        fontSize: 14,
        letterSpacing: 0,
        fontWeight: "700",
    },
    fieldGroup: {
        gap: 6,
    },
    label: {
        fontFamily: NutriFonts.body,
        color: NutriColors.muted,
        fontSize: 13,
    },
    input: {
        height: 50,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: NutriColors.line,
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 14,
        color: NutriColors.ink,
        fontFamily: NutriFonts.body,
        fontSize: 15,
    },
    passwordInputWrap: {
        height: 50,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: NutriColors.line,
        backgroundColor: "#FFFFFF",
        flexDirection: "row",
        alignItems: "center",
    },
    passwordInput: {
        flex: 1,
        height: "100%",
        paddingLeft: 14,
        paddingRight: 4,
        color: NutriColors.ink,
        fontFamily: NutriFonts.body,
        fontSize: 15,
    },
    passwordToggle: {
        width: 48,
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
    },
    passwordTogglePressed: {
        opacity: 0.7,
    },
    passwordToggleDisabled: {
        opacity: 0.45,
    },
    notice: {
        fontFamily: NutriFonts.body,
        color: NutriColors.warning,
        fontSize: 13,
        lineHeight: 18,
    },
    actions: {
        marginTop: 4,
    },
    switchModeButton: {
        marginTop: 2,
        alignSelf: "center",
        paddingVertical: 6,
    },
    switchModeText: {
        fontFamily: NutriFonts.body,
        color: NutriColors.accent,
        fontSize: 13,
    },
});
