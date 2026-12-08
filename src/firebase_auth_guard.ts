// Server-side Firebase ID token verification & Firestore RBAC enforcement.
// Verifies RS256 JWT signatures against Google's official Firebase public x509 certificates
// and checks worker/admin roles directly against Firestore without requiring IAM service accounts.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const SUPER_ADMIN_EMAIL = "gabriel.cerrejon06@gmail.com";

export type PlatformRole = "admin" | "worker" | "user";

export interface VerifiedCaller {
  ok: true;
  uid: string;
  email: string;
  name: string;
  role: PlatformRole;
  tokenExpSec: number;
}

export interface AuthFailure {
  ok: false;
  status: number;
  error: string;
}

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const JWT_TOKEN_RE = /^[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+$/;

let cachedFirebaseConfig: FirebaseAppletConfig | null = null;
function loadFirebaseConfig(): FirebaseAppletConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  const cfgPath = path.resolve(__dirname, "..", "firebase-applet-config.json");
  const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as FirebaseAppletConfig;
  cachedFirebaseConfig = {
    projectId: String(raw.projectId || ""),
    firestoreDatabaseId: String(raw.firestoreDatabaseId || "(default)"),
  };
  return cachedFirebaseConfig;
}

let cachedCerts: { map: Record<string, string>; expiresAt: number } | null = null;

async function fetchGoogleFirebaseCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.map;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(FIREBASE_CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`certs_http_${res.status}`);
    }
    const cc = res.headers.get("cache-control") || "";
    const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
    const maxAgeSec = maxAgeMatch ? Math.min(21600, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
    const map = (await res.json()) as Record<string, string>;
    cachedCerts = { map, expiresAt: now + maxAgeSec * 1000 };
    return map;
  } finally {
    clearTimeout(timeout);
  }
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    const json = Buffer.from(normalized + pad, "base64").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64");
}

const roleCache = new Map<string, { role: PlatformRole; expiresAt: number }>();

async function lookupFirestoreUserRole(uid: string, idToken: string): Promise<PlatformRole> {
  const now = Date.now();
  const hit = roleCache.get(uid);
  if (hit && now < hit.expiresAt) {
    return hit.role;
  }
  if (roleCache.size > 512) {
    for (const [k, v] of roleCache.entries()) {
      if (now >= v.expiresAt) roleCache.delete(k);
    }
  }

  const cfg = loadFirebaseConfig();
  const dbId = encodeURIComponent(cfg.firestoreDatabaseId || "(default)");
  const safeUid = encodeURIComponent(uid);
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${dbId}/documents/userRoles/${safeUid}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${idToken}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (res.status === 404) {
      roleCache.set(uid, { role: "user", expiresAt: now + 10_000 });
      return "user";
    }
    if (!res.ok) {
      return "user";
    }
    const docData = (await res.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    const rawRole = docData?.fields?.role?.stringValue || "user";
    const normalized: PlatformRole =
      rawRole === "admin" || rawRole === "worker" ? rawRole : "user";
    roleCache.set(uid, { role: normalized, expiresAt: now + 10_000 });
    return normalized;
  } catch {
    return "user";
  } finally {
    clearTimeout(timeout);
  }
}

export async function verifyFirebaseIdToken(
  rawToken: string,
): Promise<VerifiedCaller | AuthFailure> {
  const token = typeof rawToken === "string" ? rawToken.trim() : "";
  if (!token || token.length > 8192 || !JWT_TOKEN_RE.test(token)) {
    return {
      ok: false,
      status: 401,
      error: "Autenticación requerida. Inicia sesión con tu cuenta de VAXUR.",
    };
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: "Token de sesión inválido." };
  }

  const header = decodeBase64UrlJson(parts[0]);
  const payload = decodeBase64UrlJson(parts[1]);
  if (!header || !payload) {
    return { ok: false, status: 401, error: "Token de sesión malformado." };
  }

  const alg = String(header.alg || "");
  const kid = String(header.kid || "");
  if (alg !== "RS256" || !kid) {
    return { ok: false, status: 401, error: "Firma de token no admitida." };
  }

  let certs: Record<string, string>;
  try {
    certs = await fetchGoogleFirebaseCerts();
  } catch {
    return { ok: false, status: 503, error: "No se pudo verificar la identidad en este momento." };
  }

  const certPem = certs[kid];
  if (!certPem) {
    // Force refresh once in case Google rotated signing keys
    cachedCerts = null;
    try {
      certs = await fetchGoogleFirebaseCerts();
    } catch {
      return { ok: false, status: 401, error: "Clave de firma no encontrada." };
    }
  }
  const finalCert = certs[kid];
  if (!finalCert) {
    return { ok: false, status: 401, error: "Token de sesión no reconocido." };
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const sigBuf = base64UrlToBuffer(parts[2]);
  const signatureValid = verifier.verify(finalCert, sigBuf);
  if (!signatureValid) {
    return { ok: false, status: 401, error: "Firma de sesión inválida." };
  }

  const cfg = loadFirebaseConfig();
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  const aud = String(payload.aud || "");
  const iss = String(payload.iss || "");
  const uid = String(payload.sub || payload.user_id || "");
  const email = String(payload.email || "").trim().toLowerCase();
  const emailVerified = payload.email_verified === true;
  const name = String(payload.name || "").trim();

  if (!uid || uid.length > 128) {
    return { ok: false, status: 401, error: "Identidad de usuario ausente." };
  }
  if (aud !== cfg.projectId || iss !== `https://securetoken.google.com/${cfg.projectId}`) {
    return { ok: false, status: 401, error: "Token emitido para otro proyecto." };
  }
  if (exp <= nowSec || iat > nowSec + 120) {
    return { ok: false, status: 401, error: "Tu sesión ha expirado. Recarga para continuar." };
  }
  if (!emailVerified) {
    return { ok: false, status: 403, error: "Verifica tu correo electrónico para acceder." };
  }

  let role: PlatformRole = "user";
  if (email === SUPER_ADMIN_EMAIL) {
    role = "admin";
  } else {
    role = await lookupFirestoreUserRole(uid, token);
  }

  return {
    ok: true,
    uid,
    email,
    name: name || email.split("@")[0] || "Usuario",
    role,
    tokenExpSec: exp,
  };
}

export function extractFirebaseWebSocketToken(
  headers: Record<string, string | string[] | undefined>,
): string | null {
  const rawAuth = headers.authorization ?? headers.Authorization;
  const authStr = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  if (typeof authStr === "string") {
    const bearerMatch = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(
      authStr.trim(),
    );
    if (bearerMatch) return bearerMatch[1];
  }

  const rawProto = headers["sec-websocket-protocol"] ?? headers["Sec-WebSocket-Protocol"];
  const protoStr = Array.isArray(rawProto) ? rawProto.join(",") : rawProto;
  if (typeof protoStr === "string" && protoStr.length <= 12_000) {
    for (const part of protoStr.split(",")) {
      const tokenPart = part.trim();
      if (tokenPart.startsWith("firebase.")) {
        const candidate = tokenPart.slice("firebase.".length).trim();
        if (JWT_TOKEN_RE.test(candidate)) {
          return candidate;
        }
      }
    }
  }
  return null;
}

export async function verifyFirebaseBearerToken(
  request: Request,
): Promise<VerifiedCaller | AuthFailure> {
  const authHeader = request.headers.get("authorization") || "";
  const match = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(
    authHeader.trim(),
  );
  if (!match) {
    return {
      ok: false,
      status: 401,
      error: "Autenticación requerida. Inicia sesión con tu cuenta de VAXUR.",
    };
  }
  return verifyFirebaseIdToken(match[1]);
}

export async function requireWorkerOrAdmin(
  request: Request,
): Promise<VerifiedCaller | AuthFailure> {
  const verified = await verifyFirebaseBearerToken(request);
  if (!verified.ok) return verified;
  if (verified.role !== "worker" && verified.role !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Acceso restringido. Necesitas el rol Worker o Admin asignado por Dirección.",
    };
  }
  return verified;
}
