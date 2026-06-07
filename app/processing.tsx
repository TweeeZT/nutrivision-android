import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { useIsFocused } from "@react-navigation/native";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { useNutri } from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";
import { analyzeNutritionLabel } from "@/services/nutri-api";

let globalAnalyzeInFlight = false;

export default function ProcessingScreen() {
  const params = useLocalSearchParams<{ start?: string; startId?: string }>();
  const startParam = typeof params?.start === "string" ? params.start : undefined;
  const startIdParam = typeof params?.startId === "string" ? params.startId : undefined;
  const debugEnabled =
    process.env.EXPO_PUBLIC_OCR_DEBUG === "true" || __DEV__;
  const inFlightRef = useRef(false);
  const lastStartKeyRef = useRef<string | null>(null);
  const isFocused = useIsFocused();
  const {
    scanMode,
    profile,
    nutritionImageUri,
    ingredientsImageUri,
    analysis,
    isAnalyzing,
    analyzeError,
    setAnalysis,
    setIsAnalyzing,
    setAnalyzeError,
    hydrateNutritionFromAnalysis,
    resetNutritionData,
    resetAnalysisState,
  } = useNutri();

  useEffect(() => {
    const run = async () => {
      if (!isFocused) {
        return;
      }
      const startId = startIdParam ?? null;
      const legacyStart = startParam === "1";
      const startKey = startId ?? (legacyStart ? `legacy-${nutritionImageUri ?? "none"}` : null);

      if (startKey && startKey !== lastStartKeyRef.current) {
        lastStartKeyRef.current = startKey;
        resetAnalysisState();
      }

      if (!startKey && !isAnalyzing && !analysis) {
        return;
      }
      if (isAnalyzing) {
        return;
      }

      if (inFlightRef.current) {
        return;
      }
      if (globalAnalyzeInFlight) {
        return;
      }

      if (!nutritionImageUri) {
        setAnalyzeError("Foto nutrition belum tersedia. Silakan ulangi scan.");
        setIsAnalyzing(false);
        return;
      }
      if (scanMode === "nutrition+ingredients" && !ingredientsImageUri) {
        setAnalyzeError(
          "Foto ingredients belum tersedia untuk mode Nutrition + Ingredients.",
        );
        setIsAnalyzing(false);
        return;
      }

      if (analysis) {
        return;
      }

      inFlightRef.current = true;
      globalAnalyzeInFlight = true;
      resetNutritionData();
      setIsAnalyzing(true);
      setAnalyzeError(null);

      try {
        if (debugEnabled) {
          console.log("[processing] start analyze", {
            scanMode,
            hasNutritionImage: Boolean(nutritionImageUri),
            hasIngredientsImage: Boolean(ingredientsImageUri),
            profile,
          });
        }

        const response = await analyzeNutritionLabel({
          scanMode,
          nutritionImageUri,
          ingredientsImageUri,
          profile,
          minConf: 0.2,
          qualityProfile: "real_world",
          debug: debugEnabled,
        });

        if (debugEnabled) {
          const ocrDebug = (response.ocr_debug ?? {}) as Record<string, unknown>;
          const nutritionDebug =
            (ocrDebug.nutrition as Record<string, unknown> | undefined) ?? {};
          const ingredientsDebug =
            (ocrDebug.ingredients as Record<string, unknown> | undefined) ?? {};

          console.log("[processing] analyze done", {
            ok: response.ok,
            decision: response.decision?.decision,
            riskTier: response.decision?.risk_tier,
            elapsed: response.meta?.elapsed_seconds,
            validation: response.validation,
          });

          console.log("[processing] ocr raw nutrition", {
            rawText: nutritionDebug.raw_text,
            detPreview: nutritionDebug.det_preview,
          });

          if (scanMode === "nutrition+ingredients") {
            console.log("[processing] ocr raw ingredients", {
              rawText: ingredientsDebug.raw_text,
              detPreview: ingredientsDebug.det_preview,
            });
          }
        }
        setAnalysis(response);
        hydrateNutritionFromAnalysis(response);
        if (!response.ok) {
          setAnalyzeError(
            response.decision?.reasons?.[0] ??
            "Analisis gagal. Coba foto ulang dengan cahaya lebih baik.",
          );
        }
      } catch (err) {
        if (debugEnabled) {
          console.log("[processing] analyze error", err);
        }
        setAnalyzeError(
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke backend. Pastikan API aktif.",
        );
      } finally {
        inFlightRef.current = false;
        globalAnalyzeInFlight = false;
        setIsAnalyzing(false);
      }
    };

    run();
  }, [
    analysis,
    debugEnabled,
    isFocused,
    isAnalyzing,
    hydrateNutritionFromAnalysis,
    ingredientsImageUri,
    nutritionImageUri,
    profile,
    resetAnalysisState,
    scanMode,
    setAnalysis,
    setAnalyzeError,
    setIsAnalyzing,
    resetNutritionData,
    startIdParam,
    startParam,
  ]);

  return (
    <ScreenShell
      title="Memproses Data"
      subtitle="Backend sedang menjalankan OCR dan analisis nutrisi."
    >
      <View style={styles.processBox}>
        {isAnalyzing ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={NutriColors.success} />
            <Text style={styles.loadingText}>Sedang menganalisis...</Text>
          </View>
        ) : null}

        {!isAnalyzing && analyzeError ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Analisis gagal</Text>
            <Text style={styles.errorText}>{analyzeError}</Text>
          </View>
        ) : null}

        {!isAnalyzing && analysis?.ok ? (
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>Analisis selesai</Text>
            <Text style={styles.successText}>
              {analysis.decision?.decision ?? "-"}
            </Text>
            <Text style={styles.successMeta}>
              {analysis.meta?.elapsed_seconds ?? 0}s
            </Text>
          </View>
        ) : null}

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: analysis?.ok ? "100%" : "35%" },
            ]}
          />
        </View>
        <PrimaryButton
          label="Lihat Hasil"
          onPress={() => router.push("/result" as never)}
          disabled={!analysis?.ok}
        />
        <PrimaryButton
          label={analyzeError ? "Ulangi Scan" : "Kembali ke Review"}
          onPress={() =>
            router.push(
              (analyzeError ? "/scan" : "/review") as never,
            )
          }
          variant="outline"
        />
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  processBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 14,
    gap: 12,
  },
  stepCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 12,
    gap: 8,
  },
  stepText: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
    fontSize: 14,
  },
  progressTrack: {
    height: 12,
    borderRadius: 99,
    backgroundColor: "#DCE7DE",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: NutriColors.success,
  },
  loadingCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 16,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
    fontSize: 14,
  },
  errorCard: {
    backgroundColor: "#FFF1F1",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#F2B5B5",
    padding: 12,
    gap: 6,
  },
  errorTitle: {
    fontFamily: NutriFonts.label,
    color: "#9E2A2A",
    fontSize: 12,
    letterSpacing: 0,
  },
  errorText: {
    fontFamily: NutriFonts.body,
    color: "#6E2323",
    fontSize: 14,
  },
  successCard: {
    backgroundColor: "#ECF8F0",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#BFE5CA",
    padding: 12,
    gap: 5,
  },
  successTitle: {
    fontFamily: NutriFonts.label,
    color: "#1F6B43",
    fontSize: 12,
    letterSpacing: 0,
  },
  successText: {
    fontFamily: NutriFonts.body,
    color: "#174E31",
    fontSize: 14,
  },
  successMeta: {
    fontFamily: NutriFonts.body,
    color: "#3B6E53",
    fontSize: 12,
  },
});
