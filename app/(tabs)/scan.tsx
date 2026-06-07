import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import { useNutri } from "@/components/nutri/nutri-context";
import { PrimaryButton } from "@/components/nutri/primary-button";
import { ScreenShell } from "@/components/nutri/screen-shell";
import { NutriColors, NutriFonts } from "@/constants/nutri-theme";

type ScanMethod = "nutrition" | "nutrition+ingredients";
type PickerSource = "gallery" | "camera";

export default function ScanScreen() {
  const {
    scanMode,
    setScanMode,
    nutritionImageUri,
    ingredientsImageUri,
    setNutritionImageUri,
    setIngredientsImageUri,
    resetAnalysisState,
    resetScanSession,
    analysis,
    isAnalyzing,
    isHistoryPreview,
    setHistoryPreview,
    resetNutritionData,
  } = useNutri();
  const [activeMethod, setActiveMethod] = useState<ScanMethod>(scanMode);

  useFocusEffect(
    useCallback(() => {
      if (isHistoryPreview) {
        setHistoryPreview(false);
      }
      if (!isAnalyzing && analysis) {
        resetScanSession();
      }
    }, [analysis, isAnalyzing, isHistoryPreview, resetScanSession, setHistoryPreview]),
  );

  const selectMethod = (method: ScanMethod) => {
    setActiveMethod(method);
    setScanMode(method);
  };

  const openPicker = async (
    target: "nutrition" | "ingredients",
    source: PickerSource,
  ) => {
    if (source === "gallery") {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Izin dibutuhkan",
          "Akses galeri dibutuhkan agar kamu bisa memilih foto label gizi.",
        );
        return;
      }
    }

    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Izin dibutuhkan",
          "Akses kamera dibutuhkan agar kamu bisa memotret label gizi langsung.",
        );
        return;
      }
    }

    const result =
      source === "gallery"
        ? await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 1,
          allowsEditing: false,
        })
        : await ImagePicker.launchCameraAsync({
          quality: 1,
          allowsEditing: false,
        });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const value = result.assets[0].uri;
      if (target === "nutrition") {
        setNutritionImageUri(value);
      } else {
        setIngredientsImageUri(value);
      }
      resetNutritionData();
      resetAnalysisState();
    }
  };

  const continueToReview = () => {
    if (!nutritionImageUri) {
      Alert.alert(
        "Foto belum ada",
        "Pilih foto Nutrition terlebih dahulu.",
      );
      return;
    }

    if (activeMethod === "nutrition+ingredients" && !ingredientsImageUri) {
      Alert.alert(
        "Foto ingredients belum ada",
        "Untuk mode Nutrition + Ingredients, Anda harus upload foto komposisi juga.",
      );
      return;
    }

    setScanMode(activeMethod);
    resetNutritionData();
    resetAnalysisState();
    router.push("/review" as never);
  };

  const activeTitle = activeMethod === "nutrition" ? "Nutrition" : "Full Mode";

  return (
    <ScreenShell
      title="Scan Label"
      subtitle="Pilih Mode Scan Label Anda"
    >
      <Text style={styles.sectionLabel}>Pilih metode</Text>
      <View style={styles.methodSwitchRow}>
        <Pressable
          style={[
            styles.methodSwitchBtn,
            activeMethod === "nutrition" && styles.methodSwitchBtnActive,
          ]}
          onPress={() => selectMethod("nutrition")}
        >
          <Text
            style={[
              styles.methodSwitchText,
              activeMethod === "nutrition" && styles.methodSwitchTextActive,
            ]}
          >
            Nutrition
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.methodSwitchBtn,
            activeMethod === "nutrition+ingredients" &&
            styles.methodSwitchBtnActive,
          ]}
          onPress={() => selectMethod("nutrition+ingredients")}
        >
          <Text
            style={[
              styles.methodSwitchText,
              activeMethod === "nutrition+ingredients" &&
              styles.methodSwitchTextActive,
            ]}
          >
            Nutrition + Ingredients
          </Text>
        </Pressable>
      </View>

      <View style={[styles.methodCard, styles.methodCardActive]}>
        <View style={styles.methodHeader}>
          <Text style={styles.methodTitle}>{activeTitle}</Text>
        </View>

        <Text style={styles.subLabel}>Nutrition</Text>
        <View style={styles.previewCard}>
          {nutritionImageUri ? (
            <Image
              source={{ uri: nutritionImageUri }}
              style={styles.previewImage}
              contentFit="contain"
            />
          ) : (
            <View style={styles.previewPlaceholder}>
              <Text style={styles.previewPlaceholderText}>
                Belum ada foto Nutrition
              </Text>
            </View>
          )}
        </View>
        <View style={styles.actionRow}>
          <Pressable
            style={styles.actionBtn}
            onPress={() => openPicker("nutrition", "gallery")}
          >
            <Text style={styles.actionBtnText}>Buka Galeri</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn, styles.actionBtnAccent]}
            onPress={() => openPicker("nutrition", "camera")}
          >
            <Text style={[styles.actionBtnText, styles.actionBtnTextAccent]}>
              Buka Kamera
            </Text>
          </Pressable>
        </View>

        {activeMethod === "nutrition+ingredients" ? (
          <>
            <Text style={styles.subLabel}>Ingredients</Text>
            <View style={styles.previewCard}>
              {ingredientsImageUri ? (
                <Image
                  source={{ uri: ingredientsImageUri }}
                  style={styles.previewImage}
                  contentFit="contain"
                />
              ) : (
                <View style={styles.previewPlaceholder}>
                  <Text style={styles.previewPlaceholderText}>
                    Belum ada foto Ingredients
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.actionRow}>
              <Pressable
                style={styles.actionBtn}
                onPress={() => openPicker("ingredients", "gallery")}
              >
                <Text style={styles.actionBtnText}>Galeri Ingredients</Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, styles.actionBtnAccent]}
                onPress={() => openPicker("ingredients", "camera")}
              >
                <Text style={[styles.actionBtnText, styles.actionBtnTextAccent]}>
                  Kamera Ingredients
                </Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </View>

      <PrimaryButton
        label="Lanjut ke Review"
        onPress={continueToReview}
      />

    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  methodCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: NutriColors.line,
    padding: 12,
    gap: 10,
  },
  methodCardActive: {
    borderColor: NutriColors.accent,
    borderWidth: 1.4,
  },
  methodSwitchRow: {
    flexDirection: "row",
    gap: 8,
  },
  methodSwitchBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: NutriColors.line,
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  methodSwitchBtnActive: {
    borderColor: NutriColors.accent,
    backgroundColor: "#FFF2E8",
  },
  methodSwitchText: {
    fontFamily: NutriFonts.label,
    color: NutriColors.ink,
    fontSize: 11,
    letterSpacing: 0,
    textAlign: "center",
  },
  methodSwitchTextActive: {
    color: "#A14E24",
  },
  methodHeader: {
    gap: 0,
  },
  methodTitle: {
    fontFamily: NutriFonts.title,
    color: NutriColors.ink,
    fontSize: 22,
  },
  previewCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E4ECE4",
    padding: 8,
    alignItems: "center",
  },
  previewImage: {
    width: "100%",
    height: 160,
    borderRadius: 10,
    backgroundColor: "#EDF3EB",
  },
  previewPlaceholder: {
    width: "100%",
    height: 160,
    borderRadius: 10,
    backgroundColor: "#EDF3EB",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  previewPlaceholderText: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 11,
    textAlign: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  cropActionRow: {
    marginTop: 2,
  },
  cropActionBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: NutriColors.accent,
    backgroundColor: "#EEF7F2",
    paddingVertical: 10,
    alignItems: "center",
  },
  cropActionText: {
    fontFamily: NutriFonts.label,
    color: NutriColors.ink,
    fontSize: 12,
    letterSpacing: 0,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: NutriColors.line,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnAccent: {
    borderColor: NutriColors.accent,
    backgroundColor: "#FFF2E8",
  },
  actionBtnText: {
    fontFamily: NutriFonts.label,
    color: NutriColors.ink,
    fontSize: 11,
    letterSpacing: 0,
  },
  actionBtnTextAccent: {
    color: "#A14E24",
  },
  sectionLabel: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 11,
    letterSpacing: 0,
  },
  subLabel: {
    fontFamily: NutriFonts.label,
    color: NutriColors.muted,
    fontSize: 11,
    letterSpacing: 0,
  },
});
