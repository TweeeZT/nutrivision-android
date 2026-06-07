import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useNutri } from "@/components/nutri/nutri-context";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

function parseProfileNumber(value: string): number | null {
  const normalized = value.replace(",", ".").replace(/[^0-9.]/g, "");
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function bmiCategory(bmi: number): string {
  if (bmi < 17) {
    return "Sangat kurus";
  }
  if (bmi < 18.5) {
    return "Kurus";
  }
  if (bmi < 25) {
    return "Normal";
  }
  if (bmi < 27) {
    return "Gemuk";
  }
  return "Obesitas";
}

function activityMultiplier(level: string): number {
  const map: Record<string, number> = {
    "Tidak Aktif": 1.2,
    Ringan: 1.375,
    Sedang: 1.55,
    Aktif: 1.725,
    "Sangat Aktif": 1.9,
  };
  return map[level] ?? 1.375;
}

function energyAdjustmentFromBmi(bmi: number): number {
  if (bmi < 17) {
    return 350;
  }
  if (bmi < 18.5) {
    return 250;
  }
  if (bmi < 25) {
    return 0;
  }
  if (bmi < 27) {
    return -250;
  }
  return -500;
}

function formatLimit(value: number, unit: string): string {
  return `${Math.round(value)} ${unit}`;
}

export default function HomeScreen() {
  const { profile, history, remoteScanSummary } = useNutri();

  const personalizationReady =
    !!profile.gender &&
    !!profile.age &&
    !!profile.heightCm &&
    !!profile.weightKg;

  const localSummary = useMemo(() => {
    const safeCount = history.filter((item) => {
      const tier = item.riskTier.toLowerCase();
      return tier.includes("aman") || tier.includes("safe") || tier.includes("low");
    }).length;
    const warningCount = history.filter((item) => {
      const tier = item.riskTier.toLowerCase();
      return tier.includes("waspada") || tier.includes("middle") || tier.includes("medium") || tier.includes("moderate");
    }).length;
    const dangerCount = history.filter((item) => {
      const tier = item.riskTier.toLowerCase();
      return tier.includes("hindari") || tier.includes("bahaya") || tier.includes("high") || tier.includes("tinggi") || tier.includes("batasi");
    }).length;

    return {
      totalScans: history.length,
      safeCount,
      warningCount,
      dangerCount,
      otherCount: Math.max(0, history.length - safeCount - warningCount - dangerCount),
    };
  }, [history]);

  const summary = useMemo(() => {
    if (!remoteScanSummary) {
      return localSummary;
    }

    return localSummary.totalScans > remoteScanSummary.totalScans
      ? localSummary
      : remoteScanSummary;
  }, [localSummary, remoteScanSummary]);
  const personalization = useMemo(() => {
    const age = parseProfileNumber(profile.age);
    const height = parseProfileNumber(profile.heightCm);
    const weight = parseProfileNumber(profile.weightKg);

    if (!age || !height || !weight || !profile.gender) {
      return null;
    }

    const heightMeter = height / 100;
    const bmi = weight / (heightMeter * heightMeter);
    const baseBmr = 10 * weight + 6.25 * height - 5 * age;
    const bmr = profile.gender === "Pria" ? baseBmr + 5 : baseBmr - 161;
    const minimumEnergy = profile.gender === "Pria" ? 1500 : 1200;
    const energy = Math.max(
      minimumEnergy,
      Math.min(4200, bmr * activityMultiplier(profile.activityLevel) + energyAdjustmentFromBmi(bmi)),
    );

    return {
      age,
      height,
      weight,
      bmi,
      bmiCategory: bmiCategory(bmi),
      activity: profile.activityLevel || "Ringan",
      energy,
      sugar: Math.min(50, (0.1 * energy) / 4),
      sodium: 2000,
      fat: Math.min(67, (0.3 * energy) / 9),
    };
  }, [profile]);

  return (
    <ScreenShell
      title="NutriVision"
      subtitle="Ringkas dan cepat."
    >
      <View style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <View style={styles.statusCopy}>
            <Text style={styles.sectionTitle}>Status Personalisasi</Text>
            <Text style={styles.statusText}>
              {personalizationReady ? "Siap Digunakan" : "Lengkapi Profile"}
            </Text>
          </View>
          <View style={[styles.statusPill, personalizationReady && styles.statusPillReady]}>
            <Text style={styles.statusPillText}>{personalizationReady ? "AKTIF" : "TIDAK AKTIF"}</Text>
          </View>
        </View>

        {personalization ? (
          <>
            <View style={styles.profileGrid}>
              <View style={styles.profileCell}>
                <Text style={styles.profileLabel}>BB</Text>
                <Text style={styles.profileValue}>{formatLimit(personalization.weight, "kg")}</Text>
              </View>
              <View style={styles.profileCell}>
                <Text style={styles.profileLabel}>TB</Text>
                <Text style={styles.profileValue}>{formatLimit(personalization.height, "cm")}</Text>
              </View>
              <View style={styles.profileCell}>
                <Text style={styles.profileLabel}>JK</Text>
                <Text style={styles.profileValue}>{profile.gender}</Text>
              </View>
              <View style={styles.profileCell}>
                <Text style={styles.profileLabel}>Usia</Text>
                <Text style={styles.profileValue}>{formatLimit(personalization.age, "th")}</Text>
              </View>
            </View>

            <View style={styles.bmiCard}>
              <View>
                <Text style={styles.profileLabel}>BMI</Text>
                <Text style={styles.bmiValue}>{personalization.bmi.toFixed(1)}</Text>
              </View>
              <View style={styles.bmiMeta}>
                <Text style={styles.bmiCategory}>{personalization.bmiCategory}</Text>
                <Text style={styles.activityText}>Aktivitas: {personalization.activity}</Text>
              </View>
            </View>

            <View style={styles.limitGrid}>
              <View style={styles.limitCell}>
                <Text style={styles.profileLabel}>Energi</Text>
                <Text style={styles.limitValue}>{formatLimit(personalization.energy, "kkal")}</Text>
              </View>
              <View style={styles.limitCell}>
                <Text style={styles.profileLabel}>Gula</Text>
                <Text style={styles.limitValue}>{formatLimit(personalization.sugar, "g")}</Text>
              </View>
              <View style={styles.limitCell}>
                <Text style={styles.profileLabel}>Natrium</Text>
                <Text style={styles.limitValue}>{formatLimit(personalization.sodium, "mg")}</Text>
              </View>
              <View style={styles.limitCell}>
                <Text style={styles.profileLabel}>Lemak</Text>
                <Text style={styles.limitValue}>{formatLimit(personalization.fat, "g")}</Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={styles.statusText}>
            Isi jenis kelamin, usia, tinggi badan, berat badan, dan aktivitas di Profile.
          </Text>
        )}
      </View>

      <View style={styles.gridRow}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Total</Text>
          <Text style={styles.cardTitle}>{summary.totalScans}</Text>
          <Text style={styles.cardText}>Scan tersimpan</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Aman</Text>
          <Text style={styles.cardTitle}>{summary.safeCount}</Text>
          <Text style={styles.cardText}>Status aman</Text>
        </View>
      </View>

      <View style={styles.gridRow}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Waspada</Text>
          <Text style={styles.cardTitle}>{summary.warningCount}</Text>
          <Text style={styles.cardText}>Status waspada</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Hindari</Text>
          <Text style={styles.cardTitle}>{summary.dangerCount}</Text>
          <Text style={styles.cardText}>Status hindari</Text>
        </View>
      </View>

      {summary.otherCount > 0 ? (
        <View style={styles.statusCard}>
          <Text style={styles.sectionTitle}>Status Lain</Text>
          <Text style={styles.statusText}>{summary.otherCount} scan</Text>
        </View>
      ) : null}

      <View style={styles.tipCard}>
        <Text style={styles.tipLabel}>Tips Scan Akurat</Text>
        <View style={styles.tipList}>
          <Text style={styles.tipItem}>1. Foto harus terang dan tidak blur.</Text>
          <Text style={styles.tipItem}>2. Posisikan label lurus ke kamera.</Text>
          <Text style={styles.tipItem}>3. Hindari pantulan cahaya pada kemasan.</Text>
          <Text style={styles.tipItem}>4. Pastikan teks terlihat dengan baik.</Text>
        </View>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    backgroundColor: "#FFF8EF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#F0C7AA",
    padding: 12,
    gap: 10,
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  statusCopy: {
    flex: 1,
  },
  statusPill: {
    minWidth: 58,
    alignItems: "center",
    borderRadius: 999,
    backgroundColor: "#E6D8CC",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  statusPillReady: {
    backgroundColor: "#DDF0E3",
  },
  statusPillText: {
    fontFamily: NutriFonts.label,
    fontWeight: "700",
    color: NutriColors.ink,
    fontSize: 10,
    letterSpacing: 0,
  },
  profileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  profileCell: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ECD7C5",
    padding: 10,
    gap: 3,
  },
  profileLabel: {
    fontFamily: NutriFonts.label,
    fontWeight: "700",
    color: NutriColors.muted,
    fontSize: 10,
    letterSpacing: 0,
  },
  profileValue: {
    fontFamily: NutriFonts.body,
    fontWeight: "700",
    color: NutriColors.ink,
    fontSize: 14,
  },
  bmiCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#173C36",
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  bmiValue: {
    fontFamily: NutriFonts.title,
    fontWeight: "700",
    color: "#FFFFFF",
    fontSize: 26,
  },
  bmiMeta: {
    flex: 1,
    alignItems: "flex-end",
    gap: 3,
  },
  bmiCategory: {
    fontFamily: NutriFonts.body,
    fontWeight: "700",
    color: "#FFFFFF",
    fontSize: 14,
  },
  activityText: {
    fontFamily: NutriFonts.body,
    color: "#DDEBE4",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "right",
  },
  limitGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  limitCell: {
    flexBasis: "30%",
    flexGrow: 1,
    minWidth: 86,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ECD7C5",
    padding: 10,
    gap: 3,
  },
  limitValue: {
    fontFamily: NutriFonts.body,
    fontWeight: "700",
    color: NutriColors.ink,
    fontSize: 13,
  },
  gridRow: {
    flexDirection: "row",
    gap: 10,
  },
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 12,
    gap: 4,
  },
  cardLabel: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 10,
    letterSpacing: 0,
  },
  cardTitle: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 18,
  },
  cardText: {
    fontFamily: NutriFonts.body,
    color: "#556B64",
    fontSize: 12,
    lineHeight: 18,
  },
  statusText: {
    fontFamily: NutriFonts.body,
    color: "#5B412F",
    fontSize: 13,
    lineHeight: 20,
  },
  tipCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 12,
    gap: 8,
  },
  tipLabel: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 18,
  },
  tipList: {
    gap: 6,
  },
  tipItem: {
    fontFamily: NutriFonts.body,
    color: "#556B64",
    fontSize: 12,
    lineHeight: 18,
  },
  sectionTitle: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 18,
  },
});
