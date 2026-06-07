import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

export default function ModalScreen() {
  return (
    <View style={styles.root}>
      <View style={styles.sheet}>
        <Text style={styles.title}>Mulai Dengan Cerdas</Text>
        <Text style={styles.body}>
          NutriVision membantu kamu membaca tabel informasi nilai gizi dan
          mengaitkannya dengan profil BMI.
        </Text>

        <View style={styles.points}>
          <Text style={styles.point}>
            - OCR + CNN disimulasikan sepenuhnya di frontend.
          </Text>
          <Text style={styles.point}>
            - Tidak ada data yang dikirim ke backend/API.
          </Text>
          <Text style={styles.point}>
            - Hasil bisa disimpan ke riwayat lokal aplikasi.
          </Text>
        </View>

        <Pressable
          style={styles.primary}
          onPress={() => router.push("/(tabs)/profile" as never)}
        >
          <Text style={styles.primaryText}>Isi Profile Sekarang</Text>
        </Pressable>
        <Pressable style={styles.ghost} onPress={() => router.back()}>
          <Text style={styles.ghostText}>Tutup</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#10231F",
    justifyContent: "center",
    padding: 18,
  },
  sheet: {
    backgroundColor: NutriColors.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  title: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 30,
  },
  body: {
    fontFamily: NutriFonts.body,
    color: "#405E55",
    lineHeight: 22,
  },
  points: {
    backgroundColor: "#FDF4E9",
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  point: {
    fontFamily: NutriFonts.body,
    color: "#6A4A36",
    fontSize: 13,
  },
  primary: {
    height: 50,
    borderRadius: 12,
    backgroundColor: NutriColors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryText: {
    fontFamily: NutriFonts.label,
    color: "#FFFFFF",
    letterSpacing: 0,
  },
  ghost: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: NutriColors.line,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  ghostText: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
  },
});
