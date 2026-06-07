import Constants from "expo-constants";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

import type {
    ActivityLevel,
    AnalyzeResponse,
    Gender,
    Profile,
    ScanMode,
} from "@/components/nutri/nutri-context";

type AnalyzeParams = {
    scanMode: ScanMode;
    nutritionImageUri: string;
    ingredientsImageUri?: string | null;
    profile: Profile;
    minConf?: number;
    qualityProfile?: "strict" | "balanced" | "real_world";
    debug?: boolean;
};

type ExpoConfigExtra = {
    apiBaseUrl?: string;
    apiKey?: string;
};

type ManifestLike = {
    debuggerHost?: string;
};

function toBackendSex(gender: Gender): string {
    if (gender === "Wanita") {
        return "female";
    }
    if (gender === "Pria") {
        return "male";
    }
    return "male";
}

function toBackendActivity(level: ActivityLevel): string {
    const map: Record<string, string> = {
        "Tidak Aktif": "sedentary",
        Ringan: "light",
        Sedang: "moderate",
        Aktif: "active",
        "Sangat Aktif": "very_active",
    };
    return map[level] ?? "light";
}

function resolveApiBaseUrl(): string {
    const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
    if (envUrl && envUrl.trim()) {
        return envUrl.replace(/\/$/, "");
    }

    const extra = (Constants.expoConfig?.extra ?? {}) as ExpoConfigExtra;
    const ngrokFallback = "https://thrower-rigor-gab.ngrok-free.dev/api/v1";
    const hostUri = Constants.expoConfig?.hostUri;

    // Expo Go on the same Wi-Fi: derive backend host from Metro's LAN host.
    // Keep tunnel/ngrok URLs out of this path because adding :8000 to them is invalid.
    if (hostUri && hostUri.includes(":")) {
        const host = hostUri.split(":")[0]?.trim();
        const isTunnelHost =
            host.includes("ngrok") ||
            host.includes("exp.direct") ||
            host.includes("localhost") ||
            host === "127.0.0.1";
        if (host && !isTunnelHost) {
            return `http://${host}:8000/api/v1`;
        }
    }

    if (extra.apiBaseUrl && extra.apiBaseUrl.trim()) {
        const configured = extra.apiBaseUrl.replace(/\/$/, "");
        // 10.0.2.2 only works on Android emulator, not Expo Go on physical device.
        if (!configured.includes("10.0.2.2") || !hostUri) {
            return configured;
        }
    }

    // Fallback for Expo Go on physical device.
    if (hostUri && hostUri.includes(":")) {
        const host = hostUri.split(":")[0]?.trim();
        if (host) {
            return `http://${host}:8000/api/v1`;
        }
    }

    // Fallback for older manifest fields.
    const manifest = (Constants.manifest as ManifestLike | null) ?? null;
    if (manifest?.debuggerHost && manifest.debuggerHost.includes(":")) {
        const host = manifest.debuggerHost.split(":")[0]?.trim();
        if (host) {
            return `http://${host}:8000/api/v1`;
        }
    }

    return ngrokFallback;
}

function resolveApiKey(): string {
    const envKey = process.env.EXPO_PUBLIC_API_KEY;
    if (envKey && envKey.trim()) {
        return envKey.trim();
    }
    const extra = (Constants.expoConfig?.extra ?? {}) as ExpoConfigExtra;
    if (extra.apiKey && extra.apiKey.trim()) {
        return extra.apiKey.trim();
    }
    return "";
}

function resolveDebugFlag(explicit?: boolean): boolean {
    if (explicit !== undefined) {
        return explicit;
    }
    const envFlag = process.env.EXPO_PUBLIC_OCR_DEBUG;
    if (envFlag && envFlag.trim()) {
        return envFlag.trim().toLowerCase() === "true";
    }
    return __DEV__;
}

function inferMime(uri: string): string {
    const low = uri.toLowerCase();
    if (low.endsWith(".png")) {
        return "image/png";
    }
    if (low.endsWith(".webp")) {
        return "image/webp";
    }
    return "image/jpeg";
}

async function normalizeImageForUpload(uri: string, fallbackName: string) {
    try {
        const result = await manipulateAsync(
            uri,
            [{ resize: { width: 1600 } }],
            { compress: 0.9, format: SaveFormat.JPEG },
        );

        return {
            uri: result.uri,
            type: "image/jpeg",
            name: fallbackName,
        };
    } catch (error) {
        if (__DEV__) {
            console.log("[nutri-api] image normalization failed, using original uri", {
                uri,
                fallbackName,
                error: error instanceof Error ? error.message : String(error),
            });
        }

        return {
            uri,
            type: inferMime(uri),
            name: fallbackName,
        };
    }
}

function createImageField(uri: string, fallbackName: string) {
    return {
        uri,
        type: inferMime(uri),
        name: fallbackName,
    } as unknown as Blob;
}

async function parseErrorMessage(response: Response): Promise<string> {
    try {
        const payload = (await response.json()) as { detail?: string };
        if (payload?.detail && payload.detail.trim()) {
            return payload.detail;
        }
    } catch {
        // ignore JSON parse errors
    }
    return `HTTP ${response.status}`;
}

async function fetchWithTimeout(
    input: RequestInfo | URL,
    init: RequestInit,
    timeoutMs = 180000,
): Promise<Response> {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(input, { ...init, signal: controller.signal });
    } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
            throw new Error(
                "Request timeout: analisis melebihi batas tunggu aplikasi. Backend mungkin masih memproses di PC. Coba lagi atau tunggu lebih lama.",
            );
        }
        throw err;
    } finally {
        clearTimeout(id);
    }
}

export async function analyzeNutritionLabel(
    params: AnalyzeParams,
): Promise<AnalyzeResponse> {
    const endpoint =
        params.scanMode === "nutrition"
            ? "/analyze/nutrition-only"
            : "/analyze/full";

    const url = `${resolveApiBaseUrl()}${endpoint}`;
    const apiKey = resolveApiKey();

    if (__DEV__) {
        console.log("[nutri-api] request", {
            url,
            endpoint,
            scanMode: params.scanMode,
            hasIngredients: Boolean(params.ingredientsImageUri),
            hasApiKey: Boolean(apiKey),
            profile: params.profile,
        });
    }
    const form = new FormData();

    const nutritionImageField = await normalizeImageForUpload(
        params.nutritionImageUri,
        "nutrition.jpg",
    );

    form.append(
        "nutrition_image",
        nutritionImageField as unknown as Blob,
    );

    if (params.scanMode === "nutrition+ingredients") {
        if (!params.ingredientsImageUri) {
            throw new Error("Foto ingredients wajib diisi untuk mode full analysis.");
        }
        const ingredientsImageField = await normalizeImageForUpload(
            params.ingredientsImageUri,
            "ingredients.jpg",
        );
        form.append(
            "ingredients_image",
            ingredientsImageField as unknown as Blob,
        );
    }

    const age = Number(params.profile.age || "25");
    const weight = Number(params.profile.weightKg || "65");
    const height = Number(params.profile.heightCm || "170");

    form.append("sex", toBackendSex(params.profile.gender));
    form.append("age_years", String(Number.isFinite(age) ? age : 25));
    form.append("weight_kg", String(Number.isFinite(weight) ? weight : 65));
    form.append("height_cm", String(Number.isFinite(height) ? height : 170));
    form.append("activity_level", toBackendActivity(params.profile.activityLevel));
    form.append("min_conf", String(params.minConf ?? 0.2));
    form.append("quality_profile", params.qualityProfile ?? "real_world");
    form.append("debug", resolveDebugFlag(params.debug) ? "true" : "false");

    // Inference OCR/CNN can be slow on cold start, so use a longer timeout.
    const response = await fetchWithTimeout(url, {
        method: "POST",
        headers: {
            ...(apiKey ? { "X-API-Key": apiKey } : {}),
        },
        body: form,
    }, 180000);

    if (__DEV__) {
        console.log("[nutri-api] response status", {
            status: response.status,
            ok: response.ok,
            url,
        });
    }

    if (!response.ok) {
        const msg = await parseErrorMessage(response);
        if (__DEV__) {
            console.log("[nutri-api] response error", { message: msg });
        }
        throw new Error(msg);
    }

    const payload = (await response.json()) as AnalyzeResponse;
    if (__DEV__) {
        console.log("[nutri-api] response payload", {
            ok: payload?.ok,
            decision: payload?.decision?.decision,
            riskTier: payload?.decision?.risk_tier,
            elapsed: payload?.meta?.elapsed_seconds,
            model: payload?.meta?.model_name,
            mode: payload?.meta?.mode,
            nutritionKeys: payload?.nutrition ? Object.keys(payload.nutrition) : [],
            validationKeys: payload?.validation ? Object.keys(payload.validation) : [],
        });
    }

    return payload;
}
