import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

type ExpoConfigExtra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

export function assertValidEmail(email: string) {
  const normalizedEmail = email.trim();
  if (!normalizedEmail) {
    throw new Error("Email wajib diisi.");
  }
  if (!normalizedEmail.includes("@")) {
    throw new Error("Email harus mengandung tanda @.");
  }
  return normalizedEmail;
}

export function assertStrongPassword(password: string) {
  const normalizedPassword = password.trim();
  if (normalizedPassword.length < 8) {
    throw new Error("Password minimal 8 karakter.");
  }
  if (!/[A-Za-z]/.test(normalizedPassword) || !/[0-9]/.test(normalizedPassword)) {
    throw new Error("Password harus berisi huruf dan angka.");
  }
  return normalizedPassword;
}

export async function reauthenticateWithPassword(email: string, password: string): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: assertValidEmail(email),
    password,
  });

  if (error) {
    throw error;
  }
}

export type RemoteUserProfile = {
  id: string;
  full_name: string | null;
  gender: string | null;
  activity_level: string | null;
  age_years: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  profile_image_url: string | null;
};

export type CloudProfileInput = {
  fullName: string;
  gender: string;
  activityLevel: string;
  ageYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
};

function devLog(tag: string, payload: Record<string, unknown>) {
  if (__DEV__) {
    console.log(tag, payload);
  }
}

function mapGenderForDb(value: string): string | null {
  const text = value.trim().toLowerCase();
  if (text === "pria" || text === "male") {
    return "male";
  }
  if (text === "wanita" || text === "female") {
    return "female";
  }
  return null;
}

function mapActivityLevelForDb(value: string): string | null {
  const text = value.trim().toLowerCase();
  if (!text) {
    return null;
  }
  if (text === "tidak aktif" || text === "sedentary") {
    return "sedentary";
  }
  if (text === "ringan" || text === "light") {
    return "light";
  }
  if (text === "sedang" || text === "moderate") {
    return "moderate";
  }
  if (text === "aktif" || text === "active") {
    return "active";
  }
  if (text === "sangat aktif" || text === "very_active") {
    return "very_active";
  }
  return null;
}

export type PersistScanResultInput = {
  scanMode: string;
  profile: CloudProfileInput;
  analysis: Record<string, unknown> | null;
  nutritionProductName: string;
  recommendation: string;
  riskTier: string;
  status?: string;
  minConf?: number | null;
  qualityProfile?: string | null;
  modelName?: string | null;
  pipelineVersion?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  elapsedSeconds?: number | null;
};

export type RemoteScanSummary = {
  totalScans: number;
  safeCount: number;
  warningCount: number;
  dangerCount: number;
  otherCount: number;
};

export type RemoteScanHistoryItem = {
  id: string;
  createdAt: string;
  createdAtMs: number;
  productName: string;
  recommendation: string;
  riskTier: string;
  scanMode: "nutrition" | "nutrition+ingredients";
  profileSnapshot: Record<string, unknown>;
  analysisSnapshot: Record<string, unknown> | null;
};

type RpcPayload = {
  p_scan_mode: string;
  p_status?: string;
  p_product_name: string;
  p_decision_text: string;
  p_risk_tier: string;
  p_product_type: string;
  p_min_conf: number | null;
  p_quality_profile: string | null;
  p_model_name: string | null;
  p_pipeline_version: string | null;
  p_started_at: string | null;
  p_finished_at: string | null;
  p_elapsed_seconds: number | null;
  p_validation_json: Record<string, unknown>;
  p_ocr_debug_json: Record<string, unknown>;
  p_image_quality_json: Record<string, unknown>;
  p_meta_json: Record<string, unknown>;
  p_images: Record<string, unknown>[];
  p_nutrition_items: Record<string, unknown>[];
  p_ingredient_items: Record<string, unknown>[];
  p_reasons: Record<string, unknown>[];
  p_assessment: Record<string, unknown>;
};

type OcrDebugPayload = {
  domain: string;
  raw_text?: string;
  det_preview_json?: unknown;
  parse_debug_json?: Record<string, unknown>;
  roi_json?: Record<string, unknown>;
};

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  ((Constants.expoConfig?.extra ?? {}) as ExpoConfigExtra).supabaseUrl ??
  "";

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  ((Constants.expoConfig?.extra ?? {}) as ExpoConfigExtra).supabaseAnonKey ??
  "";

export const isSupabaseConfigured =
  SUPABASE_URL.trim().length > 0 && SUPABASE_ANON_KEY.trim().length > 0;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim(), {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      storage: AsyncStorage,
      skipAutoInitialize: true,
    },
  })
  : null;

let supabaseAuthInitializePromise: Promise<void> | null = null;

function isInvalidRefreshTokenError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : isRecord(error) && typeof error.message === "string"
          ? error.message
          : "";

  const normalized = message.toLowerCase();
  return (
    normalized.includes("invalid refresh token") ||
    normalized.includes("refresh token not found")
  );
}

async function suppressInvalidRefreshTokenLog<T>(task: () => Promise<T>): Promise<T> {
  const originalConsoleError = console.error;

  console.error = (...args: unknown[]) => {
    if (args.some(isInvalidRefreshTokenError)) {
      return;
    }
    originalConsoleError(...args);
  };

  try {
    return await task();
  } finally {
    console.error = originalConsoleError;
  }
}

export async function initializeSupabaseAuth(): Promise<void> {
  if (!supabase) {
    return;
  }

  if (!supabaseAuthInitializePromise) {
    supabaseAuthInitializePromise = suppressInvalidRefreshTokenLog(async () => {
      const result = await supabase.auth.initialize();
      if (result.error && isInvalidRefreshTokenError(result.error)) {
        await clearSupabaseAuthStorage();
      }
    });
  }

  return supabaseAuthInitializePromise;
}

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
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  return "";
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

function normalizeRemoteScanMode(value: unknown): "nutrition" | "nutrition+ingredients" {
  return toText(value).toLowerCase().includes("ingredient")
    ? "nutrition+ingredients"
    : "nutrition";
}

function parseAnalysisObject(analysis: Record<string, unknown> | null): Record<string, unknown> {
  return analysis && isRecord(analysis) ? analysis : {};
}

function extractRecordArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item, index) => {
    if (!isRecord(item)) {
      if (typeof item === "string" && item.trim()) {
        return [
          {
            reason_text: item.trim(),
            sort_order: index,
          },
        ];
      }
      return [];
    }

    const text = toText(
      item.reason_text ?? item.text ?? item.label ?? item.value ?? item.name,
    ).trim();

    if (!text) {
      return [];
    }

    return [
      {
        ...item,
        reason_text: text,
        sort_order: item.sort_order ?? index,
      },
    ];
  });
}

function extractReasonTexts(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (typeof item === "string") {
      const text = item.trim();
      return text ? [text] : [];
    }
    if (!isRecord(item)) {
      return [];
    }

    const text = toText(
      item.reason_text ?? item.reason ?? item.text ?? item.label ?? item.value,
    ).trim();
    return text ? [text] : [];
  });
}

function extractNutritionItems(nutrition: Record<string, unknown>): Record<string, unknown>[] {
  return Object.entries(nutrition).flatMap(([key, value], index) => {
    if (!isRecord(value) || value.value === undefined) {
      return [];
    }

    return [
      {
        nutrient_key: key,
        value: value.value,
        unit: toText(value.unit),
        source: toText(value.source),
        corrected: Boolean(value.corrected),
        confidence: value.confidence ?? null,
        is_total_per_package: toText(value.source) === "total_per_package",
        order_index: value.order_index ?? index,
      },
    ];
  });
}

function extractIngredientItems(ingredients: Record<string, unknown>): Record<string, unknown>[] {
  return Object.entries(ingredients).flatMap(([key, value], index) => {
    if (Array.isArray(value)) {
      return value.flatMap((entry, entryIndex) => {
        if (typeof entry === "string" && key === "ingredients_list" && entry.trim()) {
          return [
            {
              ingredient_text: entry.trim(),
              original_text: entry.trim(),
              sort_order: entryIndex,
            },
          ];
        }

        if (!isRecord(entry)) {
          return [];
        }

        const ingredientText = toText(
          entry.ingredient_text ?? entry.normalized_text ?? entry.text ?? entry.label,
        ).trim();

        if (!ingredientText) {
          return [];
        }

        return [
          {
            ...entry,
            ingredient_text: ingredientText,
            original_text: entry.original_text ?? ingredientText,
            sort_order: entry.sort_order ?? entryIndex,
          },
        ];
      });
    }

    if (!isRecord(value)) {
      return [];
    }

    const ingredientText = toText(
      value.ingredient_text ?? value.normalized_text ?? value.text ?? value.label ?? value.value ?? key,
    ).trim();

    if (!ingredientText) {
      return [];
    }

    return [
      {
        ...value,
        ingredient_text: ingredientText,
        original_text: value.original_text ?? ingredientText,
        sort_order: value.sort_order ?? index,
      },
    ];
  });
}

function extractOcrPayloads(analysis: Record<string, unknown>): OcrDebugPayload[] {
  const debug = isRecord(analysis.ocr_debug) ? analysis.ocr_debug : {};
  return ["nutrition", "ingredients"].flatMap((domain) => {
    const node = isRecord(debug[domain]) ? (debug[domain] as Record<string, unknown>) : null;
    if (!node) {
      return [];
    }

    return [
      {
        domain,
        raw_text: toText(node.raw_text),
        det_preview_json: node.det_preview_json ?? node.det_preview ?? [],
        parse_debug_json: isRecord(node.parse_debug_json)
          ? (node.parse_debug_json as Record<string, unknown>)
          : isRecord(node.parse_debug)
            ? (node.parse_debug as Record<string, unknown>)
            : {},
        roi_json: isRecord(node.roi_json)
          ? (node.roi_json as Record<string, unknown>)
          : isRecord(node.roi)
            ? (node.roi as Record<string, unknown>)
            : {},
      },
    ];
  });
}

function buildRpcPayload(input: PersistScanResultInput): RpcPayload {
  const analysis = parseAnalysisObject(input.analysis);
  const nutrition = isRecord(analysis.nutrition) ? analysis.nutrition : {};
  const ingredients = isRecord(analysis.ingredients) ? analysis.ingredients : {};
  const assessment = isRecord(analysis.assessment) ? analysis.assessment : {};
  const validation = isRecord(analysis.validation) ? analysis.validation : {};
  const imageQuality = isRecord(analysis.image_quality) ? analysis.image_quality : {};
  const meta = isRecord(analysis.meta) ? analysis.meta : {};
  const decision = isRecord(analysis.decision) ? analysis.decision : {};
  const ocrPayloads = extractOcrPayloads(analysis);
  const reasonRows = extractRecordArray(
    assessment.reasons ??
    (isRecord(analysis.decision) ? analysis.decision.reasons : []),
  );
  const personalizedLimits = isRecord(analysis.personalized_limits)
    ? (analysis.personalized_limits as Record<string, unknown>)
    : {};
  const dailyRatio =
    (isRecord(assessment.daily_ratio_adjusted) && assessment.daily_ratio_adjusted) ||
    (isRecord(assessment.daily_ratio) && assessment.daily_ratio) ||
    {};
  const ratioSummary = {
    daily_ratio: isRecord(assessment.daily_ratio) ? assessment.daily_ratio : {},
    daily_ratio_declared: isRecord(assessment.daily_ratio_declared) ? assessment.daily_ratio_declared : {},
    daily_ratio_adjusted: isRecord(assessment.daily_ratio_adjusted) ? assessment.daily_ratio_adjusted : {},
    active_daily_ratio: dailyRatio,
    nutrition_tiering: isRecord(assessment.nutrition_tiering) ? assessment.nutrition_tiering : {},
    guideline: isRecord(assessment.guideline) ? assessment.guideline : {},
    evaluated_based_on: assessment.evaluated_based_on ?? null,
  };
  const ingredientAssessment = {
    ingredient_signal: isRecord(assessment.ingredient_signal) ? assessment.ingredient_signal : {},
    ingredient_tiering: isRecord(assessment.ingredient_tiering) ? assessment.ingredient_tiering : {},
    ingredient_context: isRecord(assessment.ingredient_context) ? assessment.ingredient_context : {},
    high_risk_additives: isRecord(assessment.high_risk_additives) ? assessment.high_risk_additives : {},
    moderate_additives: isRecord(assessment.moderate_additives) ? assessment.moderate_additives : {},
    ingredient_quantity_adjustment_applied: assessment.ingredient_quantity_adjustment_applied ?? false,
    calibration_note: assessment.calibration_note ?? null,
    nutrition_total_declared: isRecord(assessment.nutrition_total_declared) ? assessment.nutrition_total_declared : {},
    nutrition_total_adjusted: isRecord(assessment.nutrition_total_adjusted) ? assessment.nutrition_total_adjusted : {},
  };

  return {
    p_scan_mode: input.scanMode,
    p_status: input.status,
    p_product_name: input.nutritionProductName,
    p_decision_text: input.recommendation,
    p_risk_tier: input.riskTier,
    p_product_type: input.scanMode,
    p_min_conf: input.minConf ?? null,
    p_quality_profile: input.qualityProfile ?? null,
    p_model_name: input.modelName ?? null,
    p_pipeline_version: input.pipelineVersion ?? null,
    p_started_at: input.startedAt ?? null,
    p_finished_at: input.finishedAt ?? null,
    p_elapsed_seconds: input.elapsedSeconds ?? null,
    p_validation_json: validation,
    p_ocr_debug_json: isRecord(analysis.ocr_debug) ? (analysis.ocr_debug as Record<string, unknown>) : {},
    p_image_quality_json: imageQuality,
    p_meta_json: {
      ...meta,
      scan_mode: input.scanMode,
      profile: input.profile,
      analysis_meta: meta,
      decision,
      nutrition,
      ingredients,
      assessment,
      validation,
      image_quality: imageQuality,
      ocr_payloads: ocrPayloads,
    },
    p_images: [],
    p_nutrition_items: extractNutritionItems(nutrition),
    p_ingredient_items: extractIngredientItems(ingredients),
    p_reasons: reasonRows,
    p_assessment: {
      decision_text: toText(assessment.decision) || input.recommendation,
      risk_tier: toText(assessment.risk_tier) || input.riskTier,
      product_type: toText(assessment.product_type) || input.scanMode,
      rule_type: assessment.rule_type ?? null,
      decision_base_nutrition: assessment.decision_base_nutrition ?? null,
      decision_base_ingredients: assessment.decision_base_ingredients ?? null,
      daily_limits_json: personalizedLimits,
      ratio_summary_json: ratioSummary,
      ingredient_adjustment_json: ingredientAssessment,
      reasons_json: reasonRows,
    },
  };
}

export async function fetchRemoteUserProfile(userId: string): Promise<RemoteUserProfile | null> {
  if (!supabase) {
    return null;
  }

  const fetchProfile = async (includeImageUrl: boolean) => {
    const columns = includeImageUrl
      ? "id, full_name, gender, activity_level, age_years, height_cm, weight_kg, profile_image_url"
      : "id, full_name, gender, activity_level, age_years, height_cm, weight_kg";

    return supabase
      .from("user_profiles")
      .select(columns)
      .eq("id", userId)
      .maybeSingle();
  };

  let result = await fetchProfile(true);
  if (result.error && result.error.code === "42703") {
    result = await fetchProfile(false);
  }

  const { data, error } = result;

  if (error) {
    throw error;
  }

  return (data as RemoteUserProfile | null) ?? null;
}

export async function upsertRemoteUserProfile(
  userId: string,
  profile: CloudProfileInput,
): Promise<RemoteUserProfile | null> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  devLog("[supabase] upsert profile request", {
    userId,
    payload: {
      full_name: profile.fullName.trim() || null,
      gender: mapGenderForDb(profile.gender),
      activity_level: mapActivityLevelForDb(profile.activityLevel),
      age_years: profile.ageYears,
      height_cm: profile.heightCm,
      weight_kg: profile.weightKg,
    },
  });

  const { error } = await supabase.from("user_profiles").upsert(
    {
      id: userId,
      full_name: profile.fullName.trim() || null,
      gender: mapGenderForDb(profile.gender),
      activity_level: mapActivityLevelForDb(profile.activityLevel),
      age_years: profile.ageYears,
      height_cm: profile.heightCm,
      weight_kg: profile.weightKg,
    },
    { onConflict: "id" },
  );

  if (error) {
    devLog("[supabase] upsert profile error", {
      userId,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
    throw error;
  }

  return fetchRemoteUserProfile(userId);
}

export async function persistScanResult(
  input: PersistScanResultInput,
): Promise<{ sessionId: string | null }> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const payload = buildRpcPayload(input);
  devLog("[supabase] persist scan request", {
    scanMode: input.scanMode,
    productName: input.nutritionProductName,
    recommendation: input.recommendation,
    riskTier: input.riskTier,
    payloadKeys: Object.keys(payload),
    metaKeys: Object.keys(payload.p_meta_json ?? {}),
    nutritionItemCount: payload.p_nutrition_items.length,
    ingredientItemCount: payload.p_ingredient_items.length,
    reasonCount: payload.p_reasons.length,
  });
  const { data, error } = await supabase.rpc("insert_complete_scan_result", payload);

  if (error) {
    devLog("[supabase] persist scan error", {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
    throw error;
  }

  return { sessionId: typeof data === "string" ? data : null };
}

export async function clearSupabaseAuthStorage(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const staleKeys = keys.filter(
    (key) =>
      key.startsWith("sb-") &&
      (
        key.endsWith("-auth-token") ||
        key.endsWith("-auth-token-user") ||
        key.endsWith("-auth-token-code-verifier")
      ),
  );

  if (staleKeys.length) {
    await AsyncStorage.multiRemove(staleKeys);
  }
}

export async function fetchRemoteScanSummary(userId: string): Promise<RemoteScanSummary> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const countCompletedScans = async (riskTierFilters: string[] = []): Promise<number> => {
    let query = supabase
      .from("scan_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "completed");

    if (riskTierFilters.length) {
      query = query.or(
        riskTierFilters.map((filter) => `risk_tier.ilike.%${filter}%`).join(","),
      );
    }

    const { count, error } = await query;
    if (error) {
      throw error;
    }

    return count ?? 0;
  };

  const [totalScans, safeCount, warningCount, dangerCount] = await Promise.all([
    countCompletedScans(),
    countCompletedScans(["aman", "safe", "low"]),
    countCompletedScans(["waspada", "middle", "medium", "moderate"]),
    countCompletedScans(["hindari", "bahaya", "high", "tinggi", "batasi"]),
  ]);

  return {
    totalScans,
    safeCount,
    warningCount,
    dangerCount,
    otherCount: Math.max(0, totalScans - safeCount - warningCount - dangerCount),
  };
}

export async function fetchRemoteScanHistory(
  userId: string,
  limit?: number,
): Promise<RemoteScanHistoryItem[]> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const batchSize = 1000;
  const rows: unknown[] = [];
  let from = 0;
  let remaining = limit ?? Number.POSITIVE_INFINITY;

  while (remaining > 0) {
    const pageSize = Math.min(batchSize, remaining);
    const { data, error } = await supabase
      .from("scan_sessions")
      .select(`
        id,
        created_at,
        product_name,
        decision_text,
        risk_tier,
        scan_mode,
        model_name,
        pipeline_version,
        elapsed_seconds,
        validation_json,
        ocr_debug_json,
        image_quality_json,
        meta_json,
        scan_reasons(reason_text, sort_order),
        health_assessments(
          daily_limits_json,
          ratio_summary_json,
          ingredient_adjustment_json,
          reasons_json
        )
      `)
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      throw error;
    }

    const pageRows = Array.isArray(data) ? data : [];
    rows.push(...pageRows);

    if (pageRows.length < pageSize) {
      break;
    }

    from += pageSize;
    remaining -= pageSize;
  }

  return rows.flatMap((rawRow) => {
    if (!isRecord(rawRow)) {
      return [];
    }

    const id = toText(rawRow.id).trim();
    if (!id) {
      return [];
    }

    const meta = isRecord(rawRow.meta_json) ? rawRow.meta_json : {};
    const metaDecision = isRecord(meta.decision) ? meta.decision : {};
    const metaAssessment = isRecord(meta.assessment) ? meta.assessment : {};
    const healthAssessment: Record<string, unknown> = Array.isArray(rawRow.health_assessments)
      ? rawRow.health_assessments.find(isRecord) ?? {}
      : isRecord(rawRow.health_assessments)
        ? rawRow.health_assessments
        : {};

    const assessment: Record<string, unknown> = {
      ...metaAssessment,
      daily_limits_json:
        healthAssessment.daily_limits_json ?? metaAssessment.daily_limits_json ?? {},
      ratio_summary_json:
        healthAssessment.ratio_summary_json ?? metaAssessment.ratio_summary_json ?? {},
      ingredient_adjustment_json:
        healthAssessment.ingredient_adjustment_json ??
        metaAssessment.ingredient_adjustment_json ??
        {},
      reasons_json:
        healthAssessment.reasons_json ?? metaAssessment.reasons_json ?? [],
    };
    const nutrition = isRecord(meta.nutrition) ? meta.nutrition : {};
    const ingredients = isRecord(meta.ingredients) ? meta.ingredients : {};
    const validation = isRecord(rawRow.validation_json)
      ? rawRow.validation_json
      : isRecord(meta.validation)
        ? meta.validation
        : {};
    const imageQuality = isRecord(rawRow.image_quality_json)
      ? rawRow.image_quality_json
      : isRecord(meta.image_quality)
        ? meta.image_quality
        : {};
    const ocrDebug = isRecord(rawRow.ocr_debug_json)
      ? rawRow.ocr_debug_json
      : isRecord(meta.ocr_debug)
        ? meta.ocr_debug
        : {};

    const dbReasons = Array.isArray(rawRow.scan_reasons)
      ? rawRow.scan_reasons
        .filter(isRecord)
        .sort((a, b) => (toNumber(a.sort_order) ?? 0) - (toNumber(b.sort_order) ?? 0))
      : [];
    const reasons =
      extractReasonTexts(dbReasons).length
        ? extractReasonTexts(dbReasons)
        : extractReasonTexts(
          metaAssessment.reasons ?? assessment.reasons_json ?? metaDecision.reasons,
        );

    const createdAtRaw = toText(rawRow.created_at);
    const createdAtDate = createdAtRaw ? new Date(createdAtRaw) : null;
    const createdAtMs =
      createdAtDate && Number.isFinite(createdAtDate.getTime())
        ? createdAtDate.getTime()
        : 0;
    const scanMode = normalizeRemoteScanMode(rawRow.scan_mode);
    const productName =
      toText(rawRow.product_name).trim() ||
      toText((nutrition.product_name as Record<string, unknown> | undefined)?.value).trim() ||
      "Produk Hasil Scan";
    const recommendation =
      toText(metaDecision.decision).trim() ||
      toText(rawRow.decision_text).trim() ||
      "Belum ada rekomendasi.";
    const riskTier =
      toText(metaDecision.risk_tier).trim() ||
      toText(rawRow.risk_tier).trim() ||
      "-";
    const personalizedLimits = isRecord(healthAssessment.daily_limits_json)
      ? healthAssessment.daily_limits_json
      : isRecord(assessment.daily_limits_json)
        ? assessment.daily_limits_json
        : isRecord(assessment.guideline) &&
          isRecord((assessment.guideline as Record<string, unknown>).daily_limits_used)
          ? ((assessment.guideline as Record<string, unknown>).daily_limits_used as Record<string, unknown>)
          : {};

    return [
      {
        id,
        createdAt:
          createdAtDate && Number.isFinite(createdAtDate.getTime())
            ? createdAtDate.toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
            : "-",
        createdAtMs,
        productName,
        recommendation,
        riskTier,
        scanMode,
        profileSnapshot: isRecord(meta.profile) ? meta.profile : {},
        analysisSnapshot: {
          ok: true,
          decision: {
            decision: recommendation,
            risk_tier: riskTier,
            reasons,
          },
          nutrition,
          ingredients,
          assessment,
          personalized_limits: personalizedLimits,
          validation,
          ocr_debug: ocrDebug,
          image_quality: imageQuality,
          meta: {
            elapsed_seconds: toNumber(rawRow.elapsed_seconds) ?? 0,
            model_name: toText(rawRow.model_name) || "easyocrv2",
            mode: toText(rawRow.pipeline_version) || scanMode,
          },
        },
      },
    ];
  });
}

export async function signInWithPassword(email: string, password: string): Promise<Session | null> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: assertValidEmail(email),
    password: assertStrongPassword(password),
  });

  if (error) {
    throw error;
  }

  return data.session ?? null;
}

export async function signUpWithPassword(
  email: string,
  password: string,
  fullName: string,
): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const normalizedEmail = assertValidEmail(email).toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: assertStrongPassword(password),
    options: {
      emailRedirectTo: Linking.createURL("/login"),
      data: {
        full_name: fullName.trim(),
      },
    },
  });

  if (error) {
    throw error;
  }

  if (data.session) {
    await supabase.auth.signOut();
    await clearSupabaseAuthStorage();
  }
}

export async function signOut(): Promise<void> {
  if (!supabase) {
    return;
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}

export async function updateAccountCredentials(input: {
  currentEmail: string;
  currentPassword: string;
  nextEmail: string;
  nextPassword: string;
}): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const currentEmail = assertValidEmail(input.currentEmail);
  const nextEmail = assertValidEmail(input.nextEmail);
  const currentPassword = input.currentPassword.trim();
  const nextPassword = input.nextPassword.trim();
  const needsEmailChange = nextEmail !== currentEmail;
  const needsPasswordChange = nextPassword.length > 0;

  if (!needsEmailChange && !needsPasswordChange) {
    return;
  }

  if (!currentPassword) {
    throw new Error("Password saat ini wajib diisi untuk mengubah email atau password.");
  }

  await reauthenticateWithPassword(currentEmail, currentPassword);

  if (needsEmailChange) {
    const { error } = await supabase.auth.updateUser({ email: nextEmail });
    if (error) {
      throw error;
    }
  }

  if (needsPasswordChange) {
    const { error } = await supabase.auth.updateUser({
      password: assertStrongPassword(nextPassword),
    });

    if (error) {
      throw error;
    }
  }
}
