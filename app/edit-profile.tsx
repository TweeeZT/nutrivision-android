import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import {
    ActivityLevel,
    Gender,
    useNutri,
} from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

const genders: Gender[] = ["Pria", "Wanita"];
const activityLevels: ActivityLevel[] = [
    "Tidak Aktif",
    "Ringan",
    "Sedang",
    "Aktif",
    "Sangat Aktif",
];

export default function EditProfileScreen() {
    const router = useRouter();
    const {
        session,
        isAuthBusy,
        isAuthReady,
        profile,
        setProfile,
        signOut,
        updateAccountSettings,
        saveProfileToCloud,
    } = useNutri();

    const [notice, setNotice] = useState<string | null>(null);
    const [localBusy, setLocalBusy] = useState(false);
    const [emailDraft, setEmailDraft] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const getErrorMessage = (error: unknown, fallback: string) => {
        if (error instanceof Error && error.message.trim()) {
            return error.message;
        }

        if (error && typeof error === "object" && "message" in error) {
            const message = String((error as { message?: unknown }).message ?? "").trim();
            if (message) {
                return message;
            }
        }

        return fallback;
    };

    useEffect(() => {
        if (!isAuthReady) {
            return;
        }

        if (!session) {
            router.replace("/login" as never);
        }
    }, [isAuthReady, router, session]);

    useEffect(() => {
        setEmailDraft(session?.user.email ?? "");
    }, [session?.user.email]);

    const isBusy = isAuthBusy || localBusy;

    const screenSubtitle = useMemo(() => {
        if (!isAuthReady || !session) {
            return "";
        }

        return "";
    }, [isAuthReady, session]);

    const onSaveProfile = async () => {
        try {
            setLocalBusy(true);
            setNotice(null);
            await saveProfileToCloud();
            setNotice("Profil tersimpan ke Supabase.");
        } catch (error) {
            setNotice(getErrorMessage(error, "Gagal menyimpan profil."));
        } finally {
            setLocalBusy(false);
        }
    };

    const onSaveAccount = async () => {
        const trimmedCurrentPassword = currentPassword.trim();
        const trimmedNewPassword = newPassword.trim();

        if (trimmedNewPassword || confirmPassword.trim()) {
            if (trimmedNewPassword !== confirmPassword.trim()) {
                setNotice("Password baru dan konfirmasi password harus sama.");
                return;
            }
        }

        try {
            setLocalBusy(true);
            setNotice(null);
            await updateAccountSettings({
                fullName: profile.fullName,
                currentEmail: session?.user.email ?? emailDraft,
                currentPassword: trimmedCurrentPassword,
                nextEmail: emailDraft,
                nextPassword: trimmedNewPassword,
            });

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");

            if (session?.user.email && emailDraft.trim() !== session.user.email.trim()) {
                setNotice("Perubahan email dikirim. Silakan cek email untuk konfirmasi.");
            } else if (trimmedNewPassword) {
                setNotice("Password berhasil diperbarui.");
            } else {
                setNotice("Data akun berhasil diperbarui.");
            }
        } catch (error) {
            setNotice(getErrorMessage(error, "Gagal memperbarui akun."));
        } finally {
            setLocalBusy(false);
        }
    };

    const onLogout = async () => {
        try {
            setLocalBusy(true);
            setNotice(null);
            await signOut();
        } catch (error) {
            setNotice(getErrorMessage(error, "Gagal keluar."));
        } finally {
            setLocalBusy(false);
        }
    };

    return (
        <ScreenShell title="Edit Profile" subtitle={screenSubtitle}>
            <View style={styles.appBar}>
                <View style={styles.brandRow}>
                    <View style={styles.brandBadge}>
                        <MaterialCommunityIcons name="sprout" size={16} color="#F2F7F0" />
                    </View>
                    <View>
                        <Text style={styles.brandTitle}>NutriVision</Text>
                        <Text style={styles.brandSubtitle}>Edit Profile</Text>
                    </View>
                </View>
                <View style={styles.brandPill}>
                    <Text style={styles.brandPillText}>Akun</Text>
                </View>
            </View>

            {notice ? (
                <View style={styles.noticeCard}>
                    <Text style={styles.noticeText}>{notice}</Text>
                </View>
            ) : null}

            {!session ? (
                <View style={styles.heroCard}>
                    <Text style={styles.heroTitle}>Silakan login terlebih dahulu</Text>
                    <Text style={styles.heroText}>
                        Halaman edit profil hanya tersedia untuk akun yang sudah login.
                    </Text>
                    <PrimaryButton label="Buka Login" onPress={() => router.replace("/login" as never)} />
                </View>
            ) : null}

            {session ? (
                <>
                    <View style={styles.formCard}>
                        <Text style={styles.sectionTitle}>Data Profil</Text>

                        <Text style={styles.label}>Nama Tampil</Text>
                        <TextInput
                            value={profile.fullName}
                            onChangeText={(value) => setProfile({ fullName: value })}
                            style={styles.input}
                            placeholder="Nama tampil"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Jenis Kelamin</Text>
                        <View style={styles.genderRow}>
                            {genders.map((item) => {
                                const active = profile.gender === item;
                                return (
                                    <Pressable
                                        key={item}
                                        style={[styles.genderChip, active && styles.genderChipActive]}
                                        onPress={() => setProfile({ gender: item })}
                                    >
                                        <Text
                                            style={[styles.genderChipText, active && styles.genderChipTextActive]}
                                        >
                                            {item}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Text style={styles.label}>Umur (tahun)</Text>
                        <TextInput
                            keyboardType="numeric"
                            value={profile.age}
                            onChangeText={(value) => setProfile({ age: value })}
                            style={styles.input}
                            placeholder="Contoh: 23"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Tinggi Badan (cm)</Text>
                        <TextInput
                            keyboardType="numeric"
                            value={profile.heightCm}
                            onChangeText={(value) => setProfile({ heightCm: value })}
                            style={styles.input}
                            placeholder="Contoh: 168"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Berat Badan (kg)</Text>
                        <TextInput
                            keyboardType="numeric"
                            value={profile.weightKg}
                            onChangeText={(value) => setProfile({ weightKg: value })}
                            style={styles.input}
                            placeholder="Contoh: 61"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Tingkat Aktivitas</Text>
                        <View style={styles.activityWrap}>
                            {activityLevels.map((item) => {
                                const active = profile.activityLevel === item;
                                return (
                                    <Pressable
                                        key={item}
                                        style={[styles.activityChip, active && styles.activityChipActive]}
                                        onPress={() => setProfile({ activityLevel: item })}
                                    >
                                        <Text
                                            style={[styles.activityChipText, active && styles.activityChipTextActive]}
                                        >
                                            {item}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <PrimaryButton
                            label={isBusy ? "Menyimpan profil..." : "Simpan Profil"}
                            onPress={onSaveProfile}
                        />
                    </View>

                    <View style={styles.formCard}>
                        <Text style={styles.sectionTitle}>Akun</Text>
                        <Text style={styles.sectionHint}>
                            Email baru dan password baru bisa diganti di sini. Password saat ini wajib diisi untuk otorisasi.
                        </Text>

                        <Text style={styles.label}>Email Baru</Text>
                        <TextInput
                            value={emailDraft}
                            onChangeText={setEmailDraft}
                            style={styles.input}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            placeholder="Email aktif"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Password Saat Ini</Text>
                        <TextInput
                            value={currentPassword}
                            onChangeText={setCurrentPassword}
                            style={styles.input}
                            secureTextEntry
                            placeholder="Masukkan password lama"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Password Baru</Text>
                        <TextInput
                            value={newPassword}
                            onChangeText={setNewPassword}
                            style={styles.input}
                            secureTextEntry
                            placeholder="Minimal 8 karakter, huruf dan angka"
                            placeholderTextColor="#8AA097"
                        />

                        <Text style={styles.label}>Konfirmasi Password Baru</Text>
                        <TextInput
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            style={styles.input}
                            secureTextEntry
                            placeholder="Ulangi password baru"
                            placeholderTextColor="#8AA097"
                        />

                        <PrimaryButton
                            label={isBusy ? "Menyimpan akun..." : "Simpan Perubahan Akun"}
                            onPress={onSaveAccount}
                        />
                    </View>

                    <PrimaryButton
                        label={isBusy ? "Memproses logout..." : "Logout"}
                        onPress={onLogout}
                        variant="outline"
                    />

                    <PrimaryButton
                        label="Kembali"
                        onPress={() => router.back()}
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
    appBar: {
        backgroundColor: "#1F3C35",
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    brandRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        flex: 1,
    },
    brandBadge: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#24544C",
    },
    brandTitle: {
        fontFamily: NutriFonts.title,
        color: "#F7F5E8",
        fontSize: 18,
        letterSpacing: 0,
    },
    brandSubtitle: {
        fontFamily: NutriFonts.body,
        color: "#D9E5DE",
        fontSize: 12,
    },
    brandPill: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: "#2F5D52",
    },
    brandPillText: {
        fontFamily: NutriFonts.label,
        color: "#F2F7F0",
        fontSize: 10,
        letterSpacing: 0,
    },
    debugCard: {
        backgroundColor: "#111D1A",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#29433B",
        padding: 12,
        gap: 8,
    },
    debugTitle: {
        fontFamily: NutriFonts.label,
        color: "#D7F0E3",
        fontSize: 11,
        letterSpacing: 0,
    },
    debugBody: {
        gap: 6,
    },
    debugLine: {
        fontFamily: NutriFonts.body,
        color: "#C7DDD2",
        fontSize: 11,
        lineHeight: 16,
    },
    debugHint: {
        fontFamily: NutriFonts.body,
        color: "#9BB1A7",
        fontSize: 11,
    },
    photoCard: {
        alignItems: "center",
        gap: 10,
    },
    photo: {
        width: 118,
        height: 118,
        borderRadius: 59,
        backgroundColor: "#E9F0EA",
        borderWidth: 2,
        borderColor: "#FFFFFF",
    },
    photoBtn: {
        backgroundColor: "#FFF2E8",
        borderColor: NutriColors.accent,
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 9,
    },
    photoBtnText: {
        fontFamily: NutriFonts.label,
        color: "#A14E24",
        fontSize: 11,
        letterSpacing: 0,
    },
    formCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: NutriColors.line,
        padding: 14,
        gap: 10,
    },
    sectionTitle: {
        fontFamily: NutriFonts.title,
        color: NutriColors.ink,
        fontSize: 20,
    },
    sectionHint: {
        fontFamily: NutriFonts.body,
        color: "#5E706B",
        fontSize: 12,
        lineHeight: 18,
    },
    label: {
        fontFamily: NutriFonts.label,
        color: NutriColors.muted,
        fontSize: 11,
        letterSpacing: 0,
    },
    input: {
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: NutriColors.line,
        paddingHorizontal: 14,
        backgroundColor: "#FFFFFF",
        fontFamily: NutriFonts.body,
        color: NutriColors.ink,
        fontSize: 14,
    },
    genderRow: {
        flexDirection: "row",
        gap: 8,
    },
    genderChip: {
        flex: 1,
        backgroundColor: "#FFFFFF",
        borderColor: NutriColors.line,
        borderWidth: 1,
        borderRadius: 12,
        paddingVertical: 11,
        alignItems: "center",
    },
    genderChipActive: {
        borderColor: NutriColors.accent,
        backgroundColor: "#F1FBF6",
    },
    genderChipText: {
        fontFamily: NutriFonts.label,
        color: NutriColors.ink,
        fontSize: 12,
    },
    genderChipTextActive: {
        color: NutriColors.accent,
    },
    activityWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    activityChip: {
        borderRadius: 999,
        backgroundColor: "#FFFFFF",
        borderColor: NutriColors.line,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    activityChipActive: {
        backgroundColor: "#1F3C35",
        borderColor: "#1F3C35",
    },
    activityChipText: {
        fontFamily: NutriFonts.label,
        color: NutriColors.ink,
        fontSize: 11,
    },
    activityChipTextActive: {
        color: "#FFFFFF",
    },
});
