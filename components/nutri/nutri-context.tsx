import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  copyAsync,
  documentDirectory,
  getInfoAsync,
  makeDirectoryAsync,
} from "expo-file-system/legacy";
import { router } from "expo-router";
import type { Session } from "@supabase/supabase-js";

import {
  clearSupabaseAuthStorage,
  fetchRemoteScanHistory,
  fetchRemoteUserProfile,
  fetchRemoteScanSummary,
  initializeSupabaseAuth,
  isSupabaseConfigured,
  persistScanResult,
  updateAccountCredentials,
  signInWithPassword,
  signOut as supabaseSignOut,
  signUpWithPassword,
  supabase,
  upsertRemoteUserProfile,
} from "@/services/supabase";
import type { RemoteScanHistoryItem } from "@/services/supabase";

export type Gender = "Pria" | "Wanita" | "";
export type ScanMode = "nutrition" | "nutrition+ingredients";
export type ActivityLevel =
  | "Tidak Aktif"
  | "Ringan"
  | "Sedang"
  | "Aktif"
  | "Sangat Aktif"
  | "";

export type Profile = {
  fullName: string;
  gender: Gender;
  age: string;
  heightCm: string;
  weightKg: string;
  activityLevel: ActivityLevel;
};

export type NutritionData = {
  productName: string;
  serving: string;
  energy: string;
  sugar: string;
  fat: string;
  protein: string;
  sodium: string;
};

export type ReviewData = {
  rotation: number;
  clarity: "Rendah" | "Sedang" | "Tinggi";
};

export type AnalyzeDecision = {
  decision: string;
  risk_tier: string;
  reasons: string[];
};

export type AnalyzeResponse = {
  ok: boolean;
  decision: AnalyzeDecision;
  nutrition: Record<string, unknown>;
  ingredients: Record<string, unknown>;
  assessment: Record<string, unknown>;
  personalized_limits: Record<string, unknown>;
  validation: Record<string, unknown>;
  ocr_debug: Record<string, unknown>;
  image_quality: Record<string, unknown>;
  meta: {
    elapsed_seconds: number;
    model_name: string;
    mode: string;
  };
};

export type HistoryItem = {
  id: string;
  createdAt: string;
  createdAtMs?: number;
  productName: string;
  recommendation: string;
  riskTier: string;
  bmi: number;
  scanMode: ScanMode;
  profileSnapshot: Profile;
  nutritionSnapshot: NutritionData;
  reviewSnapshot: ReviewData;
  analysisSnapshot: AnalyzeResponse | null;
  nutritionImageUri: string | null;
  ingredientsImageUri: string | null;
};

type NutriState = {
  session: Session | null;
  isAuthReady: boolean;
  isAuthBusy: boolean;
  profile: Profile;
  nutrition: NutritionData;
  review: ReviewData;
  scanMode: ScanMode;
  nutritionImageUri: string | null;
  ingredientsImageUri: string | null;
  analysis: AnalyzeResponse | null;
  isAnalyzing: boolean;
  analyzeStartedAt: number | null;
  analyzeError: string | null;
  history: HistoryItem[];
  isHistorySyncing: boolean;
  isHistoryPreview: boolean;
  historyPreviewItem: HistoryItem | null;
  remoteScanSummary: {
    totalScans: number;
    safeCount: number;
    warningCount: number;
    dangerCount: number;
    otherCount: number;
  } | null;
  setProfile: (next: Partial<Profile>) => void;
  setNutrition: (next: Partial<NutritionData>) => void;
  setReview: (next: Partial<ReviewData>) => void;
  setScanMode: (value: ScanMode) => void;
  setNutritionImageUri: (uri: string | null) => void;
  setIngredientsImageUri: (uri: string | null) => void;
  setAnalysis: (value: AnalyzeResponse | null) => void;
  setIsAnalyzing: (value: boolean) => void;
  setAnalyzeError: (value: string | null) => void;
  setHistoryPreview: (value: boolean) => void;
  hydrateNutritionFromAnalysis: (value: AnalyzeResponse | null) => void;
  resetAnalysisState: () => void;
  resetScanSession: () => void;
  resetNutritionData: () => void;
  refreshHistory: () => Promise<void>;
  saveToHistory: (recommendation: string, riskTier: string, bmi: number) => void;
  loadHistoryItem: (item: HistoryItem) => void;
  signIn: (email: string, password: string) => Promise<Session | null>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<void>;
  updateAccountSettings: (input: {
    fullName: string;
    currentEmail: string;
    currentPassword: string;
    nextEmail: string;
    nextPassword: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  saveProfileToCloud: () => Promise<void>;
};

const NutriContext = createContext<NutriState | null>(null);

const defaultNutrition: NutritionData = {
  productName: "",
  serving: "",
  energy: "",
  sugar: "",
  fat: "",
  protein: "",
  sodium: "",
};

const defaultProfile: Profile = {
  fullName: "",
  gender: "",
  age: "",
  heightCm: "",
  weightKg: "",
  activityLevel: "",
};

const defaultReview: ReviewData = {
  rotation: 0,
  clarity: "Sedang",
};

const HISTORY_STORAGE_KEY = "nutrivision.scan-history.v1";
const HISTORY_IMAGE_DIR = "nutrivision-history";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return "";
}

function normalizeGender(value: unknown): Gender {
  const text = toText(value).toLowerCase();
  if (text === "pria" || text === "male") {
    return "Pria";
  }
  if (text === "wanita" || text === "female") {
    return "Wanita";
  }
  return "";
}

function normalizeActivityLevel(value: unknown): ActivityLevel {
  const text = toText(value).toLowerCase();
  if (text === "tidak aktif" || text === "sedentary") {
    return "Tidak Aktif";
  }
  if (text === "ringan" || text === "light") {
    return "Ringan";
  }
  if (text === "sedang" || text === "moderate") {
    return "Sedang";
  }
  if (text === "aktif" || text === "active") {
    return "Aktif";
  }
  if (text === "sangat aktif" || text === "very_active") {
    return "Sangat Aktif";
  }
  return "";
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function formatNumberValue(value: unknown): string {
  const parsed = toFiniteNumber(value);
  if (parsed === null) {
    return "";
  }
  return Number.isInteger(parsed)
    ? String(parsed)
    : String(Number(parsed.toFixed(2)));
}

function getServingsMultiplier(nutritionNode: Record<string, unknown>): number {
  const node = nutritionNode.servings_per_container;
  if (!isRecord(node)) {
    return 1;
  }
  const parsed = toFiniteNumber(node.value);
  return parsed !== null && parsed > 1 ? parsed : 1;
}

function readNutritionText(
  nutritionNode: Record<string, unknown>,
  keys: string[],
  multiplier = 1,
): string {
  for (const key of keys) {
    const node = nutritionNode[key];
    if (!isRecord(node)) {
      continue;
    }
    const baseValue = toFiniteNumber(node.value);
    const value = baseValue === null ? "" : formatNumberValue(baseValue * multiplier);
    if (value) {
      return value;
    }
  }
  return "";
}

function readServingText(nutritionNode: Record<string, unknown>): string {
  const node = nutritionNode.serving_size;
  if (!isRecord(node) || node.value === undefined || node.value === null) {
    return "";
  }
  const value = formatNumberValue(node.value) || toText(node.value);
  const unit = toText(node.unit).trim();
  return `${value} ${unit}`.trim();
}

function buildNutritionSnapshotFromAnalysis(
  productName: string,
  analysisSnapshot: Record<string, unknown> | null,
): NutritionData {
  const nutritionNode =
    analysisSnapshot && isRecord(analysisSnapshot.nutrition)
      ? analysisSnapshot.nutrition
      : {};
  const multiplier = getServingsMultiplier(nutritionNode);

  return {
    productName,
    serving: readServingText(nutritionNode),
    energy: readNutritionText(nutritionNode, [
      "energi total",
      "energi",
      "energy",
      "kalori",
      "kcal",
    ], multiplier),
    sugar: readNutritionText(nutritionNode, [
      "gula",
      "gula total",
      "sugar",
      "total sugar",
      "sugars",
    ], multiplier),
    fat: readNutritionText(nutritionNode, [
      "lemak total",
      "lemak",
      "fat",
      "total fat",
    ], multiplier),
    protein: readNutritionText(nutritionNode, ["protein"], multiplier),
    sodium: readNutritionText(nutritionNode, [
      "garam",
      "natrium",
      "sodium",
      "salt",
    ], multiplier),
  };
}

function buildProfileSnapshotFromRemote(value: Record<string, unknown>): Profile {
  return {
    fullName: toText(value.fullName ?? value.full_name).trim(),
    gender: normalizeGender(value.gender),
    age: toText(value.age ?? value.ageYears ?? value.age_years),
    heightCm: toText(value.heightCm ?? value.height_cm),
    weightKg: toText(value.weightKg ?? value.weight_kg),
    activityLevel: normalizeActivityLevel(value.activityLevel ?? value.activity_level),
  };
}

function getBmiFromProfile(profile: Profile): number {
  const weight = Number(profile.weightKg);
  const heightM = Number(profile.heightCm) / 100;
  if (!weight || !heightM) {
    return 0;
  }
  return weight / (heightM * heightM);
}

function mapRemoteHistoryItem(item: RemoteScanHistoryItem): HistoryItem {
  const analysisSnapshot = isRecord(item.analysisSnapshot)
    ? (item.analysisSnapshot as AnalyzeResponse)
    : null;
  const profileSnapshot = {
    ...defaultProfile,
    ...buildProfileSnapshotFromRemote(item.profileSnapshot),
  };

  return {
    id: item.id,
    createdAt: item.createdAt,
    createdAtMs: item.createdAtMs,
    productName: item.productName,
    recommendation: item.recommendation,
    riskTier: item.riskTier,
    bmi: getBmiFromProfile(profileSnapshot),
    scanMode: item.scanMode,
    profileSnapshot,
    nutritionSnapshot: buildNutritionSnapshotFromAnalysis(
      item.productName,
      analysisSnapshot as unknown as Record<string, unknown> | null,
    ),
    reviewSnapshot: defaultReview,
    analysisSnapshot,
    nutritionImageUri: null,
    ingredientsImageUri: null,
  };
}

function mergeHistoryItems(localItems: HistoryItem[], remoteItems: HistoryItem[]): HistoryItem[] {
  const byId = new Map<string, HistoryItem>();

  remoteItems.forEach((item) => {
    byId.set(item.id, item);
  });

  localItems.forEach((item) => {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      return;
    }

    byId.set(item.id, {
      ...existing,
      ...item,
      createdAtMs: existing.createdAtMs ?? item.createdAtMs,
      recommendation: existing.recommendation || item.recommendation,
      riskTier: existing.riskTier || item.riskTier,
      analysisSnapshot: existing.analysisSnapshot ?? item.analysisSnapshot,
      nutritionImageUri: item.nutritionImageUri ?? existing.nutritionImageUri,
      ingredientsImageUri: item.ingredientsImageUri ?? existing.ingredientsImageUri,
    });
  });

  return Array.from(byId.values()).sort(
    (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0),
  );
}

function getImageExtension(uri: string): string {
  const cleaned = uri.split("?")[0] ?? uri;
  const match = cleaned.match(/\.([a-zA-Z0-9]+)$/);
  const ext = match?.[1]?.toLowerCase();
  if (!ext || ext.length > 5) {
    return "jpg";
  }
  return ext === "jpeg" ? "jpg" : ext;
}

async function persistHistoryImage(
  uri: string | null,
  historyId: string,
  role: "nutrition" | "ingredients",
): Promise<string | null> {
  if (!uri || uri.startsWith("http://") || uri.startsWith("https://")) {
    return uri;
  }

  if (!documentDirectory || uri.includes(`/${HISTORY_IMAGE_DIR}/`)) {
    return uri;
  }

  try {
    const directory = `${documentDirectory}${HISTORY_IMAGE_DIR}`;
    const directoryInfo = await getInfoAsync(directory);
    if (!directoryInfo.exists) {
      await makeDirectoryAsync(directory, { intermediates: true });
    }

    const destination = `${directory}/${historyId}-${role}.${getImageExtension(uri)}`;
    await copyAsync({ from: uri, to: destination });
    return destination;
  } catch (error) {
    console.log("[history] image persist error", error);
    return uri;
  }
}

function resolveRemoteName(session: Session | null): string {
  if (!session) {
    return "";
  }

  const metadata = session.user.user_metadata;
  if (isRecord(metadata)) {
    const fullName = toText(metadata.full_name ?? metadata.name).trim();
    if (fullName) {
      return fullName;
    }
  }

  return session.user.email?.trim() ?? "";
}

export function NutriProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isAuthBusy, setIsAuthBusy] = useState<boolean>(false);
  const [profile, setProfileState] = useState<Profile>(defaultProfile);
  const [nutrition, setNutritionState] =
    useState<NutritionData>(defaultNutrition);
  const [review, setReviewState] = useState<ReviewData>(defaultReview);
  const [scanMode, setScanMode] = useState<ScanMode>("nutrition");
  const [nutritionImageUri, setNutritionImageUri] = useState<string | null>(
    null,
  );
  const [ingredientsImageUri, setIngredientsImageUri] = useState<string | null>(
    null,
  );
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analyzeStartedAt, setAnalyzeStartedAt] = useState<number | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistorySyncing, setIsHistorySyncing] = useState<boolean>(false);
  const [isHistoryPreview, setHistoryPreview] = useState<boolean>(false);
  const [historyPreviewItem, setHistoryPreviewItem] =
    useState<HistoryItem | null>(null);
  const [historyLoadedKey, setHistoryLoadedKey] = useState<string | null>(null);
  const [remoteScanSummary, setRemoteScanSummary] = useState<NutriState["remoteScanSummary"]>(null);
  const suppressSignUpSessionRef = useRef(false);

  const clearAuthState = useCallback(async () => {
    setSession(null);
    setProfileState(defaultProfile);
    setHistory([]);
    setIsHistorySyncing(false);
    setHistoryPreview(false);
    setHistoryPreviewItem(null);
    setHistoryLoadedKey(null);
    setRemoteScanSummary(null);
    try {
      await clearSupabaseAuthStorage();
    } catch (storageError) {
      console.log("[supabase] clear auth storage error", storageError);
    }
  }, []);

  const activeHistoryStorageKey = session?.user.id
    ? `${HISTORY_STORAGE_KEY}.${session.user.id}`
    : null;

  useEffect(() => {
    let alive = true;

    if (!activeHistoryStorageKey) {
      setHistory([]);
      setHistoryLoadedKey(null);
      return () => {
        alive = false;
      };
    }

    setHistory([]);
    setHistoryLoadedKey(null);

    void AsyncStorage.getItem(activeHistoryStorageKey)
      .then((raw) => {
        if (!alive || !raw) {
          if (alive) {
            setHistoryLoadedKey(activeHistoryStorageKey);
          }
          return;
        }

        try {
          const parsed = JSON.parse(raw) as unknown;
          if (!Array.isArray(parsed)) {
            setHistory([]);
            setHistoryLoadedKey(activeHistoryStorageKey);
            return;
          }

          const nextHistory = parsed.flatMap((item) => {
            if (!item || typeof item !== "object") {
              return [];
            }

            const record = item as Partial<HistoryItem>;
            if (
              typeof record.id !== "string" ||
              typeof record.createdAt !== "string" ||
              typeof record.productName !== "string" ||
              typeof record.recommendation !== "string" ||
              typeof record.riskTier !== "string" ||
              typeof record.bmi !== "number"
            ) {
              return [];
            }

            const nextItem: HistoryItem = {
              id: record.id,
              createdAt: record.createdAt,
              createdAtMs:
                typeof record.createdAtMs === "number" &&
                  Number.isFinite(record.createdAtMs)
                  ? record.createdAtMs
                  : undefined,
              productName: record.productName,
              recommendation: record.recommendation,
              riskTier: record.riskTier,
              bmi: record.bmi,
              scanMode:
                record.scanMode === "nutrition+ingredients"
                  ? record.scanMode
                  : "nutrition",
              profileSnapshot: {
                ...defaultProfile,
                ...(isRecord(record.profileSnapshot) ? {
                  fullName: toText(record.profileSnapshot.fullName),
                  gender: normalizeGender(record.profileSnapshot.gender),
                  age: toText(record.profileSnapshot.age),
                  heightCm: toText(record.profileSnapshot.heightCm),
                  weightKg: toText(record.profileSnapshot.weightKg),
                  activityLevel: normalizeActivityLevel(record.profileSnapshot.activityLevel),
                } : {}),
              },
              nutritionSnapshot: {
                ...defaultNutrition,
                ...(isRecord(record.nutritionSnapshot) ? {
                  productName: toText(record.nutritionSnapshot.productName),
                  serving: toText(record.nutritionSnapshot.serving),
                  energy: toText(record.nutritionSnapshot.energy),
                  sugar: toText(record.nutritionSnapshot.sugar),
                  fat: toText(record.nutritionSnapshot.fat),
                  protein: toText(record.nutritionSnapshot.protein),
                  sodium: toText(record.nutritionSnapshot.sodium),
                } : {}),
              },
              reviewSnapshot: {
                ...defaultReview,
                ...(isRecord(record.reviewSnapshot) ? {
                  rotation: typeof record.reviewSnapshot.rotation === "number" ? record.reviewSnapshot.rotation : defaultReview.rotation,
                  clarity:
                    record.reviewSnapshot.clarity === "Rendah" ||
                      record.reviewSnapshot.clarity === "Sedang" ||
                      record.reviewSnapshot.clarity === "Tinggi"
                      ? record.reviewSnapshot.clarity
                      : defaultReview.clarity,
                } : {}),
              },
              analysisSnapshot: isRecord(record.analysisSnapshot)
                ? (record.analysisSnapshot as AnalyzeResponse)
                : null,
              nutritionImageUri:
                typeof record.nutritionImageUri === "string"
                  ? record.nutritionImageUri
                  : null,
              ingredientsImageUri:
                typeof record.ingredientsImageUri === "string"
                  ? record.ingredientsImageUri
                  : null,
            };

            return [nextItem];
          });

          if (nextHistory.length) {
            setHistory(
              nextHistory.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)),
            );
          } else {
            setHistory([]);
          }
          setHistoryLoadedKey(activeHistoryStorageKey);
        } catch (error) {
          console.log("[history] load error", error);
          setHistory([]);
          setHistoryLoadedKey(activeHistoryStorageKey);
        }
      })
      .catch((error) => {
        if (alive) {
          console.log("[history] storage read error", error);
          setHistory([]);
          setHistoryLoadedKey(activeHistoryStorageKey);
        }
      });

    return () => {
      alive = false;
    };
  }, [activeHistoryStorageKey]);

  useEffect(() => {
    if (!activeHistoryStorageKey || historyLoadedKey !== activeHistoryStorageKey) {
      return;
    }

    void AsyncStorage.setItem(activeHistoryStorageKey, JSON.stringify(history)).catch((error) => {
      console.log("[history] storage write error", error);
    });
  }, [activeHistoryStorageKey, history, historyLoadedKey]);

  const applyRemoteProfile = useCallback(
    (
      remoteName: string,
      remoteGender: unknown,
      remoteActivity: unknown,
      remoteAge: unknown,
      remoteHeight: unknown,
      remoteWeight: unknown,
    ) => {
      setProfileState((prev) => ({
        ...prev,
        fullName: remoteName || prev.fullName,
        gender: normalizeGender(remoteGender) || prev.gender,
        activityLevel: normalizeActivityLevel(remoteActivity) || prev.activityLevel,
        age: toText(remoteAge) || prev.age,
        heightCm: toText(remoteHeight) || prev.heightCm,
        weightKg: toText(remoteWeight) || prev.weightKg,
      }));
    },
    [],
  );

  const syncProfileFromSession = useCallback(
    async (nextSession: Session | null) => {
      if (!nextSession) {
        return;
      }

      const remoteProfile = await fetchRemoteUserProfile(nextSession.user.id);
      if (remoteProfile) {
        applyRemoteProfile(
          remoteProfile.full_name?.trim() || resolveRemoteName(nextSession),
          remoteProfile.gender,
          remoteProfile.activity_level,
          remoteProfile.age_years,
          remoteProfile.height_cm,
          remoteProfile.weight_kg,
        );
        return;
      }

      applyRemoteProfile(resolveRemoteName(nextSession), "", "", "", "", "");
    },
    [applyRemoteProfile],
  );

  const syncScanSummaryFromSession = useCallback(async (nextSession: Session | null) => {
    if (!nextSession) {
      setRemoteScanSummary(null);
      return;
    }

    try {
      setRemoteScanSummary(null);
      const summary = await fetchRemoteScanSummary(nextSession.user.id);
      setRemoteScanSummary(summary);
    } catch (error) {
      console.log("[history] summary load error", error);
      setRemoteScanSummary(null);
    }
  }, []);

  const syncScanHistoryFromSession = useCallback(async (nextSession: Session | null) => {
    if (!nextSession) {
      setHistory([]);
      return;
    }

    if (!isSupabaseConfigured) {
      return;
    }

    try {
      setIsHistorySyncing(true);
      const remoteHistory = await fetchRemoteScanHistory(nextSession.user.id);
      const remoteItems = remoteHistory.map(mapRemoteHistoryItem);
      setHistory((prev) => mergeHistoryItems(prev, remoteItems));
    } catch (error) {
      console.log("[history] remote load error", error);
    } finally {
      setIsHistorySyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!session || !activeHistoryStorageKey || historyLoadedKey !== activeHistoryStorageKey) {
      return;
    }

    void syncScanHistoryFromSession(session);
  }, [
    activeHistoryStorageKey,
    historyLoadedKey,
    session,
    syncScanHistoryFromSession,
  ]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsAuthReady(true);
      return;
    }

    let alive = true;

    void (async () => {
      await initializeSupabaseAuth();

      const { data, error } = await supabase.auth.getSession();
      if (!alive) {
        return;
      }

      if (error) {
        console.log("[supabase] getSession error", error.message);
        const errorMessage = error.message.toLowerCase();
        if (
          errorMessage.includes("invalid refresh token") ||
          errorMessage.includes("refresh token not found")
        ) {
          await clearAuthState();
          setIsAuthReady(true);
          return;
        }
      }

      const nextSession = data.session ?? null;
      setSession(nextSession);
      setIsAuthReady(true);

      if (nextSession) {
        void syncProfileFromSession(nextSession);
        void syncScanSummaryFromSession(nextSession);
        void syncScanHistoryFromSession(nextSession);
      } else {
        setRemoteScanSummary(null);
      }
    })();

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (suppressSignUpSessionRef.current && nextSession) {
        setSession(null);
        setIsAuthReady(true);
        void supabaseSignOut();
        void clearSupabaseAuthStorage();
        return;
      }

      setSession(nextSession);
      setIsAuthReady(true);

      if (!nextSession) {
        void clearAuthState();
        return;
      }

      void syncProfileFromSession(nextSession);
      void syncScanSummaryFromSession(nextSession);
      void syncScanHistoryFromSession(nextSession);
    });

    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [clearAuthState, syncProfileFromSession, syncScanHistoryFromSession, syncScanSummaryFromSession]);

  const readNutritionNode = (
    node: Record<string, unknown>,
    keys: string[],
  ): Record<string, unknown> | null => {
    for (const key of keys) {
      const val = node[key];
      if (val && typeof val === "object") {
        return val as Record<string, unknown>;
      }
    }
    return null;
  };

  const toNumber = (value: unknown): number | null => {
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
  };

  const formatNumber = (value: number): string => {
    if (!Number.isFinite(value)) {
      return "";
    }
    return Number.isInteger(value)
      ? String(value)
      : String(Number(value.toFixed(2)));
  };

  const hydrateNutritionFromAnalysis = useCallback(
    (value: AnalyzeResponse | null) => {
      if (!value || !value.nutrition) {
        return;
      }
      const nutritionNode = value.nutrition as Record<string, unknown>;
      const servingNode = nutritionNode.serving_size as
        | Record<string, unknown>
        | undefined;
      const servingVal =
        servingNode && servingNode.value !== undefined
          ? `${String(servingNode.value)} ${String(servingNode.unit ?? "")}`.trim()
          : "";
      const servingsMultiplier = getServingsMultiplier(nutritionNode);

      const readHydratedValue = (keys: string[]): string => {
        const nutrientNode = readNutritionNode(nutritionNode, keys);
        if (!nutrientNode) {
          return "";
        }

        const baseValue = toNumber(nutrientNode.value);
        if (baseValue === null) {
          return "";
        }

        return formatNumber(baseValue * servingsMultiplier);
      };

      setNutritionState((prev) => ({
        ...prev,
        serving: servingVal || "",
        energy: readHydratedValue(["energi total", "energi", "energy", "kalori", "kcal"]),
        sugar: readHydratedValue(["gula"]),
        fat: readHydratedValue(["lemak total", "lemak"]),
        protein: readHydratedValue(["protein"]),
        sodium: readHydratedValue(["garam", "natrium", "sodium"]),
      }));
    },
    [],
  );

  const resetAnalysisState = useCallback(() => {
    setAnalysis(null);
    setAnalyzeError(null);
    setIsAnalyzing(false);
    setAnalyzeStartedAt(null);
    setHistoryPreview(false);
    setHistoryPreviewItem(null);
  }, []);

  const resetScanSession = useCallback(() => {
    resetAnalysisState();
    setNutritionState(defaultNutrition);
    setReviewState(defaultReview);
    setNutritionImageUri(null);
    setIngredientsImageUri(null);
    setHistoryPreview(false);
  }, [resetAnalysisState]);

  const resetNutritionData = useCallback(() => {
    setNutritionState(defaultNutrition);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setIsAuthBusy(true);
      try {
        const nextSession = await signInWithPassword(email, password);
        setSession(nextSession);
        if (nextSession) {
          await syncProfileFromSession(nextSession);
          await syncScanSummaryFromSession(nextSession);
          await syncScanHistoryFromSession(nextSession);
        }
        return nextSession;
      } finally {
        setIsAuthBusy(false);
      }
    },
    [syncProfileFromSession, syncScanHistoryFromSession, syncScanSummaryFromSession],
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      setIsAuthBusy(true);
      suppressSignUpSessionRef.current = true;
      try {
        await signUpWithPassword(email, password, fullName);
        setSession(null);
        setRemoteScanSummary(null);
      } finally {
        suppressSignUpSessionRef.current = false;
        setIsAuthBusy(false);
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    setIsAuthBusy(true);
    try {
      await supabaseSignOut();
      setSession(null);
      setProfileState(defaultProfile);
      setHistory([]);
      setIsHistorySyncing(false);
      setHistoryPreview(false);
      setHistoryPreviewItem(null);
      setHistoryLoadedKey(null);
      setRemoteScanSummary(null);
      resetScanSession();
      router.replace("/login" as never);
    } finally {
      setIsAuthBusy(false);
    }
  }, [resetScanSession]);

  const saveProfileToCloud = useCallback(async () => {
    if (!session) {
      throw new Error("Silakan login terlebih dahulu.");
    }

    const remoteProfile = await upsertRemoteUserProfile(session.user.id, {
      fullName: profile.fullName,
      gender: profile.gender,
      activityLevel: profile.activityLevel,
      ageYears: Number(profile.age) || null,
      heightCm: Number(profile.heightCm) || null,
      weightKg: Number(profile.weightKg) || null,
    });

    if (remoteProfile) {
      setProfileState((prev) => ({
        ...prev,
        fullName: remoteProfile.full_name?.trim() || prev.fullName,
        gender:
          normalizeGender(remoteProfile.gender) || prev.gender,
        activityLevel:
          normalizeActivityLevel(remoteProfile.activity_level) ||
          prev.activityLevel,
        age: remoteProfile.age_years === null ? prev.age : String(remoteProfile.age_years),
        heightCm: remoteProfile.height_cm === null ? prev.heightCm : String(remoteProfile.height_cm),
        weightKg: remoteProfile.weight_kg === null ? prev.weightKg : String(remoteProfile.weight_kg),
      }));
    }
  }, [profile.activityLevel, profile.age, profile.fullName, profile.gender, profile.heightCm, profile.weightKg, session]);

  const refreshHistory = useCallback(async () => {
    if (!session) {
      return;
    }

    await syncScanHistoryFromSession(session);
    await syncScanSummaryFromSession(session);
  }, [session, syncScanHistoryFromSession, syncScanSummaryFromSession]);

  const updateAccountSettings = useCallback(
    async ({
      fullName,
      currentEmail,
      currentPassword,
      nextEmail,
      nextPassword,
    }: {
      fullName: string;
      currentEmail: string;
      currentPassword: string;
      nextEmail: string;
      nextPassword: string;
    }) => {
      if (!session) {
        throw new Error("Silakan login terlebih dahulu.");
      }

      const normalizedFullName = fullName.trim();
      const normalizedCurrentEmail = currentEmail.trim();
      const normalizedNextEmail = nextEmail.trim();

      await updateAccountCredentials({
        currentEmail: normalizedCurrentEmail,
        currentPassword,
        nextEmail: normalizedNextEmail,
        nextPassword,
      });

      const remoteProfile = await upsertRemoteUserProfile(session.user.id, {
        fullName: normalizedFullName,
        gender: profile.gender,
        activityLevel: profile.activityLevel,
        ageYears: Number(profile.age) || null,
        heightCm: Number(profile.heightCm) || null,
        weightKg: Number(profile.weightKg) || null,
      });

      if (remoteProfile) {
        setProfileState((prev) => ({
          ...prev,
          fullName: remoteProfile.full_name?.trim() || prev.fullName,
          gender:
            normalizeGender(remoteProfile.gender) || prev.gender,
          activityLevel:
            normalizeActivityLevel(remoteProfile.activity_level) ||
            prev.activityLevel,
          age: remoteProfile.age_years === null ? prev.age : String(remoteProfile.age_years),
          heightCm: remoteProfile.height_cm === null ? prev.heightCm : String(remoteProfile.height_cm),
          weightKg: remoteProfile.weight_kg === null ? prev.weightKg : String(remoteProfile.weight_kg),
        }));
      }
    },
    [profile.activityLevel, profile.age, profile.gender, profile.heightCm, profile.weightKg, session],
  );

  const value = useMemo<NutriState>(
    () => ({
      session,
      isAuthReady,
      isAuthBusy,
      profile,
      nutrition,
      review,
      scanMode,
      nutritionImageUri,
      ingredientsImageUri,
      analysis,
      isAnalyzing,
      analyzeStartedAt,
      analyzeError,
      history,
      isHistorySyncing,
      isHistoryPreview,
      historyPreviewItem,
      remoteScanSummary,
      setProfile: (next) => setProfileState((prev) => ({ ...prev, ...next })),
      setNutrition: (next) =>
        setNutritionState((prev) => ({ ...prev, ...next })),
      setReview: (next) => setReviewState((prev) => ({ ...prev, ...next })),
      setScanMode,
      setNutritionImageUri,
      setIngredientsImageUri,
      setAnalysis,
      setIsAnalyzing: (value) => {
        setIsAnalyzing(value);
        if (value) {
          setAnalyzeStartedAt(Date.now());
        } else {
          setAnalyzeStartedAt(null);
        }
      },
      setAnalyzeError,
      setHistoryPreview: (value) => {
        setHistoryPreview(value);
        if (!value) {
          setHistoryPreviewItem(null);
        }
      },
      hydrateNutritionFromAnalysis,
      resetAnalysisState,
      resetScanSession,
      resetNutritionData,
      refreshHistory,
      saveToHistory: (recommendation, riskTier, bmi) => {
        const safeProductName =
          nutrition.productName.trim() || "Produk Hasil Scan";
        const currentAnalysis = analysis;
        const localId = `local-${Date.now()}`;
        const createdAtMs = Date.now();
        const historyItem = {
          id: localId,
          createdAt: new Date(createdAtMs).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          createdAtMs,
          productName: safeProductName,
          recommendation,
          riskTier,
          bmi,
          scanMode,
          profileSnapshot: { ...profile },
          nutritionSnapshot: { ...nutrition },
          reviewSnapshot: { ...review },
          analysisSnapshot: currentAnalysis ? { ...currentAnalysis } : null,
          nutritionImageUri,
          ingredientsImageUri,
        };

        console.log("[history] save requested", {
          productName: safeProductName,
          recommendation,
          riskTier,
          bmi,
          hasSession: Boolean(session),
          hasAnalysis: Boolean(currentAnalysis),
          configured: isSupabaseConfigured,
        });

        setHistory((prev) => [historyItem, ...prev]);

        void (async () => {
          try {
            const [savedNutritionImageUri, savedIngredientsImageUri] =
              await Promise.all([
                persistHistoryImage(nutritionImageUri, localId, "nutrition"),
                persistHistoryImage(ingredientsImageUri, localId, "ingredients"),
              ]);

            setHistory((prev) =>
              prev.map((item) =>
                item.id === localId
                  ? {
                    ...item,
                    nutritionImageUri: savedNutritionImageUri,
                    ingredientsImageUri: savedIngredientsImageUri,
                  }
                  : item,
              ),
            );

            if (!session || !currentAnalysis || !isSupabaseConfigured) {
              return;
            }

            const startedAt = analyzeStartedAt
              ? new Date(analyzeStartedAt).toISOString()
              : null;

            const persisted = await persistScanResult({
              scanMode,
              profile: {
                fullName: profile.fullName,
                gender: profile.gender,
                activityLevel: profile.activityLevel,
                ageYears: Number(profile.age) || null,
                heightCm: Number(profile.heightCm) || null,
                weightKg: Number(profile.weightKg) || null,
              },
              analysis: currentAnalysis as unknown as Record<string, unknown>,
              nutritionProductName: safeProductName,
              recommendation,
              riskTier,
              minConf: 0.2,
              qualityProfile: "real_world",
              modelName: currentAnalysis.meta?.model_name ?? null,
              pipelineVersion: currentAnalysis.meta?.mode ?? null,
              startedAt,
              finishedAt: new Date().toISOString(),
              elapsedSeconds:
                currentAnalysis.meta?.elapsed_seconds ??
                (analyzeStartedAt
                  ? Math.max(0, Math.round((Date.now() - analyzeStartedAt) / 1000))
                  : null),
            });
            console.log("[history] persisted to supabase", {
              productName: safeProductName,
              riskTier,
            });

            if (persisted.sessionId) {
              setHistory((prev) =>
                mergeHistoryItems(
                  prev.map((item) =>
                    item.id === localId
                      ? { ...item, id: persisted.sessionId ?? item.id }
                      : item,
                  ),
                  [],
                ),
              );
            }
            void syncScanSummaryFromSession(session);
            void syncScanHistoryFromSession(session);
          } catch (error) {
            console.log("[history] persist scan error", error);
          }
        })();
      },
      loadHistoryItem: (item) => {
        setHistoryPreviewItem(item);
        setHistoryPreview(true);
      },
      signIn,
      signUp,
      updateAccountSettings,
      signOut,
      saveProfileToCloud,
    }),
    [
      analyzeError,
      analyzeStartedAt,
      analysis,
      history,
      isHistoryPreview,
      isHistorySyncing,
      historyPreviewItem,
      remoteScanSummary,
      refreshHistory,
      hydrateNutritionFromAnalysis,
      ingredientsImageUri,
      isAnalyzing,
      isAuthBusy,
      isAuthReady,
      nutrition,
      nutritionImageUri,
      profile,
      review,
      resetAnalysisState,
      resetScanSession,
      resetNutritionData,
      scanMode,
      saveProfileToCloud,
      session,
      setAnalyzeError,
      setAnalysis,
      signIn,
      signOut,
      signUp,
      syncScanHistoryFromSession,
      syncScanSummaryFromSession,
      updateAccountSettings,
    ],
  );

  return (
    <NutriContext.Provider value={value}>{children}</NutriContext.Provider>
  );
}

export function useNutri() {
  const context = useContext(NutriContext);
  if (!context) {
    throw new Error("useNutri must be used within NutriProvider");
  }

  return context;
}
