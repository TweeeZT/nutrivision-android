import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { HistoryItem, useNutri } from "@/components/nutri/nutri-context";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

export default function HistoryScreen() {
  const {
    history,
    isAnalyzing,
    isHistorySyncing,
    analyzeStartedAt,
    analysis,
    loadHistoryItem,
    refreshHistory,
  } = useNutri();
  const [nowTs, setNowTs] = useState<number>(Date.now());

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory]),
  );

  useEffect(() => {
    if (!isAnalyzing) {
      return;
    }

    const timer = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, [isAnalyzing]);

  const elapsedSeconds = analyzeStartedAt
    ? Math.max(0, Math.floor((nowTs - analyzeStartedAt) / 1000))
    : 0;
  const hasActiveTask = isAnalyzing || Boolean(analyzeStartedAt && analysis);
  const activeProgress = isAnalyzing
    ? Math.min(92, 18 + elapsedSeconds * 6)
    : hasActiveTask
      ? 100
      : 0;
  const activeTaskLabel = isAnalyzing
    ? "OCR + parsing sedang berjalan"
    : hasActiveTask
      ? "Scan terakhir selesai"
      : "";

  const openHistoryItem = (item: HistoryItem) => {
    loadHistoryItem(item);
    router.push("/result" as never);
  };

  return (
    <ScreenShell
      title="History"
      subtitle="Riwayat Scan Anda Bisa Dilihat Disini"
    >
      {hasActiveTask ? (
        <View style={styles.activeCard}>
          <Text style={styles.activeTitle}>Scan Aktif</Text>
          <Text style={styles.activeText}>{activeTaskLabel}</Text>
          <Text style={styles.activeMeta}>
            {isAnalyzing
              ? `Durasi proses: ${elapsedSeconds}s`
              : "Status: selesai"}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${activeProgress}%` }]} />
          </View>
          <Pressable
            style={styles.activeCta}
            onPress={() =>
              router.push(
                (isAnalyzing
                  ? "/processing"
                  : "/result") as never,
              )
            }
          >
            <Text style={styles.activeCtaText}>
              {isAnalyzing ? "Lihat Proses" : "Lihat Hasil Terakhir"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {isHistorySyncing ? (
        <View style={styles.syncCard}>
          <Text style={styles.syncText}>Menyinkronkan riwayat tersimpan...</Text>
        </View>
      ) : null}

      {history.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Belum ada scan</Text>
          <Text style={styles.emptyText}>
            Lakukan scan lalu simpan hasil untuk melihat riwayat.
          </Text>
          <Pressable
            style={styles.emptyCta}
            onPress={() => router.push("/scan" as never)}
          >
            <Text style={styles.emptyCtaText}>Mulai Scan Pertama</Text>
          </Pressable>
        </View>
      ) : (
        history.map((item) => (
          <Pressable
            key={item.id}
            style={styles.itemCard}
            onPress={() => openHistoryItem(item)}
          >
            <Text style={styles.itemDate}>{item.createdAt}</Text>
            <Text style={styles.itemName}>{item.productName}</Text>
            <Text style={styles.itemRecommendation}>{item.recommendation}</Text>
            <View style={styles.itemMetaRow}>
              <Text style={styles.itemTier}>Tier: {item.riskTier}</Text>
              <Text style={styles.itemBmi}>BMI: {item.bmi.toFixed(1)}</Text>
            </View>
            <Text style={styles.itemAction}>Lihat detail</Text>
          </Pressable>
        ))
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  activeCard: {
    backgroundColor: "#E8F4EC",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#BAD6C2",
    gap: 8,
  },
  activeTitle: {
    fontFamily: NutriFonts.label,
    color: "#2D5245",
    fontSize: 11,
    letterSpacing: 0,
  },
  activeText: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 20,
  },
  activeMeta: {
    fontFamily: NutriFonts.body,
    color: "#3C6556",
    fontSize: 13,
  },
  progressTrack: {
    height: 10,
    borderRadius: 99,
    backgroundColor: "#CFE3D6",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#2E7D58",
  },
  activeCta: {
    marginTop: 2,
    backgroundColor: "#2E7D58",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  activeCtaText: {
    fontFamily: NutriFonts.label,
    color: "#FFFFFF",
    fontSize: 12,
    letterSpacing: 0,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    gap: 9,
  },
  syncCard: {
    backgroundColor: "#EEF5F2",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#C8DED5",
  },
  syncText: {
    fontFamily: NutriFonts.body,
    color: "#35584D",
    fontSize: 13,
  },
  emptyTitle: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 22,
  },
  emptyText: {
    fontFamily: NutriFonts.body,
    color: NutriColors.muted,
    lineHeight: 22,
  },
  emptyCta: {
    marginTop: 6,
    backgroundColor: NutriColors.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  emptyCtaText: {
    fontFamily: NutriFonts.label,
    color: "#FFFFFF",
    fontSize: 13,
    letterSpacing: 0,
  },
  itemCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    gap: 4,
  },
  itemMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
  },
  itemDate: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 11,
  },
  itemName: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 20,
  },
  itemRecommendation: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
    fontSize: 14,
  },
  itemBmi: {
    fontFamily: NutriFonts.body,
    color: "#3B5C52",
    fontSize: 13,
  },
  itemTier: {
    fontFamily: NutriFonts.label,
    color: "#6A4F3A",
    fontSize: 11,
    letterSpacing: 0,
  },
  itemAction: {
    marginTop: 4,
    fontFamily: NutriFonts.label,
    color: NutriColors.accent,
    fontSize: 11,
    letterSpacing: 0,
  },
});
