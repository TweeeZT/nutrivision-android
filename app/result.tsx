import { Image } from "expo-image";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useNutri } from "@/components/nutri/nutri-context";
import type { AnalyzeResponse } from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

type RowProps = {
  label: string;
  value: string | number;
  unit: string;
};

function NutritionRow({ label, value, unit }: RowProps) {
  const renderedValue = value === null || value === undefined ? "-" : String(value);
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowInputWrap}>
        <Text style={styles.rowValue}>{renderedValue}</Text>
        <Text style={styles.rowUnit}>{unit}</Text>
      </View>
    </View>
  );
}

type RatioBarProps = {
  label: string;
  productValue: number | null;
  limitValue: number | null;
  unit: string;
};

function RatioBar({ label, productValue, limitValue, unit }: RatioBarProps) {
  const ratio =
    productValue !== null && limitValue && limitValue > 0
      ? productValue / limitValue
      : null;
  const percentText = ratio === null ? "-" : `${Math.round(ratio * 100)}%`;
  const widthPercent = ratio === null ? 0 : Math.min(100, Math.round(ratio * 100));

  return (
    <View style={styles.ratioRowWrap}>
      <View style={styles.ratioHeader}>
        <Text style={styles.ratioLabel}>{label}</Text>
        <Text style={styles.ratioValue}>
          {productValue === null ? "-" : `${productValue} ${unit}`} / {limitValue === null ? "-" : `${limitValue} ${unit}`} ({percentText})
        </Text>
      </View>
      <View style={styles.ratioTrack}>
        <View style={[styles.ratioFill, { width: `${widthPercent}%` }]} />
      </View>
    </View>
  );
}

function getBmi(weightKg: string, heightCm: string) {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!w || !h) {
    return 0;
  }
  return w / (h * h);
}

function getBmiCategory(bmi: number) {
  if (bmi === 0) {
    return "Data belum lengkap";
  }
  if (bmi < 18.5) {
    return "Kurus";
  }
  if (bmi < 23) {
    return "Normal";
  }
  if (bmi < 25) {
    return "Berisiko";
  }
  if (bmi < 30) {
    return "Obesitas I";
  }
  return "Obesitas II";
}

function parseLimit(
  analysis: AnalyzeResponse | null,
  key: string,
  unit: string,
): string {
  const node = analysis?.personalized_limits as Record<string, unknown> | undefined;
  const nested = node?.daily_limits as Record<string, unknown> | undefined;
  const value = node?.[key] ?? nested?.[key];
  if (value === null || value === undefined || value === "") {
    return "-";
  }
  return `${String(value)} ${unit}`.trim();
}

function parseLimitNumber(analysis: AnalyzeResponse | null, key: string): number | null {
  const node = analysis?.personalized_limits as Record<string, unknown> | undefined;
  const nested = node?.daily_limits as Record<string, unknown> | undefined;
  const value = node?.[key] ?? nested?.[key];
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function shortNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

function extractTextReasons(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => {
      if (typeof item === "string") {
        return item.trim();
      }
      if (isRecord(item)) {
        const text = item.reason_text ?? item.reason ?? item.text ?? item.label;
        return typeof text === "string" ? text.trim() : "";
      }
      return "";
    })
    .filter(Boolean);
}

function isGenericReason(reason: string): boolean {
  const lower = reason.toLowerCase();
  return (
    lower.includes("verdict dihitung") ||
    lower.includes("keputusan diambil") ||
    lower.includes("nilai yang tidak ada") ||
    lower.includes("tidak ada indikator risiko dominan")
  );
}

function activeRatioDetail(analysis: AnalyzeResponse | null): Record<string, unknown> {
  const assessment = isRecord(analysis?.assessment) ? analysis.assessment : {};
  const ratioSummary = isRecord(assessment.ratio_summary_json)
    ? assessment.ratio_summary_json
    : {};

  const candidates = [
    assessment.daily_ratio_adjusted,
    assessment.daily_ratio,
    isRecord(ratioSummary.active_daily_ratio) ? ratioSummary.active_daily_ratio : null,
    isRecord(ratioSummary.daily_ratio_adjusted) ? ratioSummary.daily_ratio_adjusted : null,
    isRecord(ratioSummary.daily_ratio) ? ratioSummary.daily_ratio : null,
  ];

  for (const candidate of candidates) {
    if (isRecord(candidate) && isRecord(candidate.detail)) {
      return candidate.detail;
    }
  }
  return {};
}

function buildRatioReason(analysis: AnalyzeResponse | null, riskTier: string): string {
  const detail = activeRatioDetail(analysis);
  const labels: Record<string, string> = {
    gula: "gula",
    garam: "natrium",
    "energi total": "energi",
    "lemak total": "lemak total",
  };

  const rows = Object.entries(detail)
    .map(([key, raw]) => {
      if (!isRecord(raw) || !labels[key]) {
        return null;
      }
      const ratio = toNumber(raw.ratio);
      const percentDaily = toNumber(raw.percent_daily) ?? (ratio !== null ? ratio * 100 : null);
      if (percentDaily === null) {
        return null;
      }
      return {
        key,
        label: labels[key],
        percentDaily,
        value: toNumber(raw.value),
        limit: toNumber(raw.daily_limit),
        unit: typeof raw.unit === "string" ? raw.unit : "",
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => b.percentDaily - a.percentDaily);

  const dominant = rows[0];
  if (!dominant || dominant.percentDaily < 5) {
    return "";
  }

  const tier = riskTier.toLowerCase();
  const prefix =
    tier.includes("hindari") ||
      tier.includes("batasi") ||
      tier.includes("bahaya") ||
      tier.includes("high")
      ? "Hindari konsumsi karena"
      : tier.includes("waspada") ||
        tier.includes("middle") ||
        tier.includes("medium") ||
        tier.includes("moderate")
        ? "Waspada karena"
        : "Aman, nutrisi tertinggi adalah";
  const valueText =
    dominant.value !== null && dominant.limit !== null
      ? ` (${shortNumber(dominant.value)} ${dominant.unit} dari ${shortNumber(dominant.limit)} ${dominant.unit})`
      : "";

  return `${prefix} ${dominant.label} mencapai ${shortNumber(dominant.percentDaily)}% batas konsumsi harian${valueText}.`;
}

function buildVerdictReason(analysis: AnalyzeResponse | null, riskTier: string): string {
  const ratioReason = buildRatioReason(analysis, riskTier);
  if (ratioReason) {
    return ratioReason;
  }

  const assessment = isRecord(analysis?.assessment) ? analysis.assessment : {};
  const reasons = [
    ...extractTextReasons(analysis?.decision?.reasons),
    ...extractTextReasons(assessment.reasons),
    ...extractTextReasons(assessment.reasons_json),
  ];
  const specificReason = reasons.find((reason) => !isGenericReason(reason));

  if (specificReason) {
    return specificReason;
  }

  return "";
}

function readNutritionValue(
  analysis: AnalyzeResponse | null,
  keys: string[],
): number | null {
  const nutrition = analysis?.nutrition as Record<string, unknown> | undefined;
  if (!nutrition) {
    return null;
  }
  for (const key of keys) {
    const node = nutrition[key] as Record<string, unknown> | undefined;
    const value = node?.value;
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function displayValue(value: number | null, fallback: string): string {
  if (value === null) {
    return fallback || "-";
  }
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function firstNutritionValue(
  analysis: AnalyzeResponse | null,
  keys: string[],
): number | null {
  return readNutritionValue(analysis, keys);
}

export default function ResultScreen() {
  const {
    profile,
    nutrition,
    analysis,
    scanMode,
    nutritionImageUri,
    ingredientsImageUri,
    saveToHistory,
    resetScanSession,
    isHistoryPreview,
    historyPreviewItem,
    setHistoryPreview,
  } = useNutri();

  const resultProfile =
    isHistoryPreview && historyPreviewItem
      ? historyPreviewItem.profileSnapshot
      : profile;
  const resultNutrition =
    isHistoryPreview && historyPreviewItem
      ? historyPreviewItem.nutritionSnapshot
      : nutrition;
  const resultAnalysis =
    isHistoryPreview && historyPreviewItem
      ? historyPreviewItem.analysisSnapshot
      : analysis;
  const resultScanMode =
    isHistoryPreview && historyPreviewItem
      ? historyPreviewItem.scanMode
      : scanMode;
  const resultNutritionImageUri =
    isHistoryPreview && historyPreviewItem
      ? historyPreviewItem.nutritionImageUri
      : nutritionImageUri;
  const resultIngredientsImageUri =
    isHistoryPreview && historyPreviewItem
      ? historyPreviewItem.ingredientsImageUri
      : ingredientsImageUri;

  const recommendation =
    resultAnalysis?.decision?.decision ?? "Belum ada hasil analisis backend.";
  const riskTier = resultAnalysis?.decision?.risk_tier ?? "-";
  const primaryReason = buildVerdictReason(resultAnalysis, riskTier);
  const bmi = getBmi(resultProfile.weightKg, resultProfile.heightCm);
  const bmiCategory = getBmiCategory(bmi);

  const nutritionNode = (resultAnalysis?.nutrition ?? {}) as Record<string, unknown>;
  const servingsNode = nutritionNode.servings_per_container as
    | Record<string, unknown>
    | undefined;

  const servingsMultiplier = (() => {
    if (!servingsNode || servingsNode.value === undefined) {
      return null;
    }
    const parsed = Number(servingsNode.value);
    if (!Number.isFinite(parsed) || parsed <= 1) {
      return null;
    }
    return parsed;
  })();

  const applyServingsMultiplier = (value: number | null) => {
    if (value === null || value === undefined) {
      return value;
    }
    if (!servingsMultiplier) {
      return value;
    }
    return value * servingsMultiplier;
  };

  const snapshotNumber = (value: string): number | null => {
    if (!value.trim()) {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const totalNutritionValue = (keys: string[], snapshotValue: string): number | null => {
    const parsedFromAnalysis = firstNutritionValue(resultAnalysis, keys);
    if (parsedFromAnalysis !== null) {
      return applyServingsMultiplier(parsedFromAnalysis);
    }
    return snapshotNumber(snapshotValue);
  };

  const energyValue = totalNutritionValue(
    ["energi total", "energi", "energy", "kalori", "kcal"],
    resultNutrition.energy,
  );
  const sugarValue = totalNutritionValue(
    ["gula", "gula total", "sugar", "total sugar", "sugars"],
    resultNutrition.sugar,
  );
  const fatValue = totalNutritionValue(
    ["lemak total", "lemak", "fat", "total fat"],
    resultNutrition.fat,
  );
  const proteinValue = totalNutritionValue(
    ["protein"],
    resultNutrition.protein,
  );
  const sodiumValue = totalNutritionValue(
    ["garam", "natrium", "sodium", "salt"],
    resultNutrition.sodium,
  );

  const sugarLimit = parseLimitNumber(resultAnalysis, "sugar_g");
  const fatLimit = parseLimitNumber(resultAnalysis, "total_fat_g");
  const sodiumLimit = parseLimitNumber(resultAnalysis, "sodium_mg");
  const energyLimit = parseLimitNumber(resultAnalysis, "energy_kcal");

  return (
    <ScreenShell
      title="Hasil & Rekomendasi"
      subtitle="Ringkasan hasil analisis dan rekomendasi konsumsi."
    >
      <View style={styles.recoCard}>
        <Text style={styles.recoTitle}>Verdict</Text>
        <Text style={styles.recoTier}>{riskTier.toUpperCase()}</Text>
        <Text style={styles.recoText}>{recommendation}</Text>
        {primaryReason ? (
          <Text style={styles.recoNote}>{primaryReason}</Text>
        ) : null}
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>BMI</Text>
          <Text style={styles.metricValue}>{bmi ? bmi.toFixed(1) : "-"}</Text>
          <Text style={styles.metricHint}>{bmiCategory}</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>Risk Tier</Text>
          <Text style={styles.metricValue}>{riskTier.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.limitCard}>
        <Text style={styles.limitTitle}>Batas Harian Personal</Text>
        <Text style={styles.limitText}>
          Energi: {parseLimit(resultAnalysis, "energy_kcal", "kkal")}
        </Text>
        <Text style={styles.limitText}>
          Gula: {parseLimit(resultAnalysis, "sugar_g", "g")}
        </Text>
        <Text style={styles.limitText}>
          Sodium: {parseLimit(resultAnalysis, "sodium_mg", "mg")}
        </Text>
        <Text style={styles.limitText}>
          Lemak Total: {parseLimit(resultAnalysis, "total_fat_g", "g")}
        </Text>
      </View>

      <View style={styles.limitCard}>
        <Text style={styles.limitTitle}>Persentase vs Batas Harian</Text>
        <RatioBar
          label="Energi"
          productValue={energyValue}
          limitValue={energyLimit}
          unit="kkal"
        />
        <RatioBar
          label="Gula"
          productValue={sugarValue}
          limitValue={sugarLimit}
          unit="g"
        />
        <RatioBar
          label="Lemak Total"
          productValue={fatValue}
          limitValue={fatLimit}
          unit="g"
        />
        <RatioBar
          label="Natrium"
          productValue={sodiumValue}
          limitValue={sodiumLimit}
          unit="mg"
        />
      </View>

      {!resultAnalysis ? (
        <View style={styles.warnCard}>
          <Text style={styles.warnTitle}>Belum ada hasil</Text>
          <Text style={styles.warnText}>
            Jalankan proses analisis terlebih dahulu.
          </Text>
        </View>
      ) : null}

      <View style={styles.previewCard}>
        <Text style={styles.previewTitle}>Foto Nutrition</Text>
        {resultNutritionImageUri ? (
          <Image
            source={{ uri: resultNutritionImageUri }}
            style={styles.previewImage}
            contentFit="contain"
          />
        ) : (
          <View style={styles.previewPlaceholder}>
            <Text style={styles.previewPlaceholderText}>
              Foto nutrition belum tersedia.
            </Text>
          </View>
        )}
      </View>

      {resultScanMode === "nutrition+ingredients" ? (
        <View style={styles.previewCard}>
          <Text style={styles.previewTitle}>Foto Ingredients</Text>
          {resultIngredientsImageUri ? (
            <Image
              source={{ uri: resultIngredientsImageUri }}
              style={styles.previewImage}
              contentFit="contain"
            />
          ) : (
            <View style={styles.previewPlaceholder}>
              <Text style={styles.previewPlaceholderText}>
                Foto ingredients belum tersedia.
              </Text>
            </View>
          )}
        </View>
      ) : null}

      <NutritionRow
        label="Energi"
        value={displayValue(energyValue, resultNutrition.energy)}
        unit="kkal"
      />
      <NutritionRow
        label="Gula"
        value={displayValue(sugarValue, resultNutrition.sugar)}
        unit="g"
      />
      <NutritionRow
        label="Lemak"
        value={displayValue(fatValue, resultNutrition.fat)}
        unit="g"
      />
      <NutritionRow
        label="Protein"
        value={displayValue(proteinValue, resultNutrition.protein)}
        unit="g"
      />
      <NutritionRow
        label="Natrium"
        value={displayValue(sodiumValue, resultNutrition.sodium)}
        unit="mg"
      />

      {isHistoryPreview ? (
        <PrimaryButton
          label="Kembali ke History"
          onPress={() => {
            setHistoryPreview(false);
            router.push("/(tabs)/history" as never);
          }}
        />
      ) : (
        <>
          <PrimaryButton
            label="Simpan ke Riwayat"
            onPress={() => {
              saveToHistory(recommendation, riskTier, bmi);
              resetScanSession();
              router.push("/(tabs)/history" as never);
            }}
            disabled={!resultAnalysis?.ok}
          />
          <PrimaryButton
            label="Kembali ke Processing"
            onPress={() => router.push("/processing" as never)}
            variant="outline"
          />
        </>
      )}

    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: NutriColors.line,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  rowLabel: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
  },
  rowInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowValue: {
    flex: 1,
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 18,
  },
  rowUnit: {
    minWidth: 42,
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 11,
  },
  warnCard: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#F1C7A7",
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  warnTitle: {
    fontFamily: NutriFonts.label,
    color: "#7E4D32",
    fontSize: 11,
    letterSpacing: 0,
  },
  warnText: {
    fontFamily: NutriFonts.body,
    color: "#5B412F",
    fontSize: 13,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: NutriColors.line,
    gap: 4,
  },
  metricLabel: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 10,
  },
  metricValue: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 25,
  },
  metricHint: {
    fontFamily: NutriFonts.body,
    color: "#416A5D",
    fontSize: 13,
  },
  recoCard: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#F1C7A7",
    borderRadius: 14,
    padding: 12,
    gap: 7,
  },
  recoTitle: {
    fontFamily: NutriFonts.label,
    color: "#7E4D32",
    letterSpacing: 0,
    fontSize: 10,
  },
  recoTier: {
    fontFamily: NutriFonts.title,
    color: "#3D2A22",
    fontSize: 22,
    fontWeight: "700",
  },
  recoText: {
    fontFamily: NutriFonts.body,
    color: "#3D2A22",
    lineHeight: 21,
  },
  recoNote: {
    fontFamily: NutriFonts.body,
    color: "#93674F",
    fontSize: 12,
  },
  limitCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 12,
    gap: 4,
  },
  limitTitle: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 11,
    letterSpacing: 0,
    marginBottom: 2,
  },
  limitText: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
    fontSize: 13,
  },
  ratioRowWrap: {
    gap: 6,
    marginTop: 6,
  },
  ratioHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  ratioLabel: {
    fontFamily: NutriFonts.body,
    color: NutriColors.ink,
    fontSize: 13,
  },
  ratioValue: {
    fontFamily: NutriFonts.label,
    color: "#35584D",
    fontSize: 11,
  },
  ratioTrack: {
    height: 10,
    borderRadius: 99,
    backgroundColor: "#DCE7DE",
    overflow: "hidden",
  },
  ratioFill: {
    height: "100%",
    backgroundColor: NutriColors.warning,
  },
  cnnFill: {
    height: "100%",
    backgroundColor: NutriColors.success,
  },
  previewCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: NutriColors.line,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  previewTitle: {
    fontFamily: NutriFonts.label,
    color: "#2E6150",
    fontSize: 11,
    letterSpacing: 0,
  },
  previewImage: {
    width: "100%",
    height: 180,
    borderRadius: 10,
    backgroundColor: "#EDF3EB",
  },
  previewPlaceholder: {
    width: "100%",
    height: 180,
    borderRadius: 10,
    backgroundColor: "#EDF3EB",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  previewPlaceholderText: {
    fontFamily: NutriFonts.body,
    color: "#6F887F",
    fontSize: 12,
    textAlign: "center",
  },
});
