import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { useNutri } from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors } from "@/constants/nutri-theme";

export default function ReviewScreen() {
  const {
    scanMode,
    review,
    setReview,
    nutritionImageUri,
    ingredientsImageUri,
  } = useNutri();
  const canStartAnalysis =
    Boolean(nutritionImageUri) &&
    (scanMode !== "nutrition+ingredients" || Boolean(ingredientsImageUri));

  useEffect(() => {
    if (review.rotation !== 0 || review.clarity !== "Sedang") {
      setReview({ rotation: 0, clarity: "Sedang" });
    }
  }, [review.clarity, review.rotation, setReview]);

  return (
    <ScreenShell title="Review" subtitle="Periksa foto sebelum analisis.">
      <View style={styles.previewCard}>
        {nutritionImageUri ? (
          <Image
            source={{ uri: nutritionImageUri }}
            style={styles.previewImage}
            contentFit="contain"
          />
        ) : (
          <View style={styles.previewPlaceholder} />
        )}
      </View>

      {scanMode === "nutrition+ingredients" ? (
        <View style={styles.previewCard}>
          {ingredientsImageUri ? (
            <Image
              source={{ uri: ingredientsImageUri }}
              style={styles.previewImage}
              contentFit="contain"
            />
          ) : (
            <View style={styles.previewPlaceholder} />
          )}
        </View>
      ) : null}

      <PrimaryButton
        label="Mulai Analisis"
        onPress={() =>
          router.push({
            pathname: "/processing",
            params: { startId: String(Date.now()) },
          } as never)
        }
        disabled={!canStartAnalysis}
      />
      <PrimaryButton
        label="Kembali ke Scan"
        onPress={() => router.back()}
        variant="outline"
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  previewCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 8,
    backgroundColor: "#FFFFFF",
  },
  previewImage: {
    width: "100%",
    height: 240,
    borderRadius: 10,
    backgroundColor: "#EDF3EB",
  },
  previewPlaceholder: {
    width: "100%",
    height: 240,
    borderRadius: 10,
    backgroundColor: "#EDF3EB",
  },
});
