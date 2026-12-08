import nodeCrypto from "node:crypto";
import { WebSocket as NodeWebSocket, WebSocketServer } from "ws";

interface UpgradeIncomingRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface UpgradeSocket {
  write(chunk: string | Uint8Array): boolean;
  destroy(): void;
}
import {
  type PlatformRole,
  type VerifiedCaller,
  extractFirebaseWebSocketToken,
  verifyFirebaseIdToken,
} from "./firebase_auth_guard";
import { verifyWebSocketOrigin } from "./security";
import type {
  MultiplayerAnim,
  MultiplayerAppearance,
  MultiplayerEmoteKind,
  MultiplayerMode,
  MultiplayerPlayerState,
  MultiplayerPose,
  MultiplayerServerMessage,
  MultiplayerSocketAttachment,
  VoiceSignalKind,
} from "./types";

const MP_MAX_WS_BYTES = 32_768;
const MP_STALE_TIMEOUT_MS = 120_000;
const MP_HTTP_SESSION_TTL_MS = 35_000;
const MP_POSE_WINDOW_MS = 1_000;
const MP_MAX_POSES_PER_WINDOW = 60;
const MP_MIN_PROFILE_INTERVAL_MS = 200;
const MP_MIN_EMOTE_INTERVAL_MS = 250;
const MP_MIN_CHAT_INTERVAL_MS = 500;

const AUTHORIZED_OFFICE_ROOMS = new Set<string>([
  "c-vaxur-studio",
  "c-vaxur-ai",
  "c-vaxur-innova",
  "c-vaxur-numbers",
]);

const MP_VALID_ANIMS = new Set<MultiplayerAnim>([
  "idle",
  "walk",
  "run",
  "crouch",
  "jump",
  "ride",
  "sit",
  "wave",
]);
const MP_VALID_EMOTES = new Set<MultiplayerEmoteKind>(["wave", "jump", "cheer"]);
const MP_VALID_VOICE_SIGNALS = new Set<VoiceSignalKind>([
  "offer",
  "answer",
  "ice",
  "voice_join",
  "voice_leave",
]);
const MP_RIDE_ID_RE = /^[a-zA-Z0-9_#-]+$/;
const MP_ROOM_ID_RE = /^[a-zA-Z0-9_-]+$/;
const MP_STYLE_TOKEN_RE = /^[a-zA-Z0-9_-]{1,24}$/;
const MP_COLOR_TOKEN_RE = /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z0-9_-]{1,24})$/;
const MP_CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;

const DEFAULT_MP_APPEARANCE: Readonly<MultiplayerAppearance> = {
  skin: "#f2c29b",
  hairStyle: "short",
  hairColor: "#3b281e",
  hatStyle: "none",
  hatColor: "#d9534f",
  eyeStyle: "classic",
  accessory: "none",
  accessoryColor: "#4a90d9",
  topStyle: "tee",
  topColor: "#3b82f6",
  bottomStyle: "jeans",
  bottomColor: "#1e3a5f",
  shoeColor: "#e5e7eb",
  bodyGender: "neutral",
  bodyHeight: 1.0,
  bodyBuild: 1.0,
};

const DEFAULT_MP_POSE: Readonly<MultiplayerPose> = {
  mode: "walk",
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  vx: 0,
  vz: 0,
  anim: "idle",
  ride: null,
  seat: 0,
  room: null,
};

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function stripMpControlChars(raw: string): string {
  return raw.replace(MP_CONTROL_CHARS_RE, "");
}

function sanitizeMpName(raw: unknown, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  return stripMpControlChars(raw).replace(/\s+/g, " ").trim().slice(0, 16);
}

function sanitizeMpChatText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return stripMpControlChars(raw).replace(/\s+/g, " ").trim().slice(0, 140);
}

function sanitizeMpDivision(raw: unknown, fallback = "Explorer"): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = stripMpControlChars(raw).trim().slice(0, 24);
  return ["Explorer", "Studio", "AI", "Innova", "Numbers"].includes(cleaned) ? cleaned : fallback;
}

function sanitizeMpLevel(raw: unknown, fallback = 1): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.max(1, Math.min(999, Math.trunc(raw)));
}

function sanitizeMpToken(raw: unknown, re: RegExp, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = stripMpControlChars(raw).trim().slice(0, 24);
  return re.test(cleaned) ? cleaned : fallback;
}

function sanitizeMpAppearance(
  raw: unknown,
  fallback: Readonly<MultiplayerAppearance> = DEFAULT_MP_APPEARANCE,
): MultiplayerAppearance {
  const obj = isPlainRecord(raw) ? raw : {};
  const rawGender = typeof obj.bodyGender === "string" ? obj.bodyGender.trim() : "";
  const bodyGender: "neutral" | "male" | "female" =
    rawGender === "male" || rawGender === "female" || rawGender === "neutral"
      ? rawGender
      : fallback.bodyGender || "neutral";
  const bodyHeight = clampMpRound(obj.bodyHeight, 0.84, 1.16, 100, fallback.bodyHeight ?? 1.0);
  const bodyBuild = clampMpRound(obj.bodyBuild, 0.82, 1.28, 100, fallback.bodyBuild ?? 1.0);
  return {
    skin: sanitizeMpToken(obj.skin, MP_COLOR_TOKEN_RE, fallback.skin),
    hairStyle: sanitizeMpToken(obj.hairStyle, MP_STYLE_TOKEN_RE, fallback.hairStyle),
    hairColor: sanitizeMpToken(obj.hairColor, MP_COLOR_TOKEN_RE, fallback.hairColor),
    hatStyle: sanitizeMpToken(obj.hatStyle, MP_STYLE_TOKEN_RE, fallback.hatStyle),
    hatColor: sanitizeMpToken(obj.hatColor, MP_COLOR_TOKEN_RE, fallback.hatColor),
    eyeStyle: sanitizeMpToken(obj.eyeStyle, MP_STYLE_TOKEN_RE, fallback.eyeStyle),
    accessory: sanitizeMpToken(obj.accessory, MP_STYLE_TOKEN_RE, fallback.accessory),
    accessoryColor: sanitizeMpToken(obj.accessoryColor, MP_COLOR_TOKEN_RE, fallback.accessoryColor),
    topStyle: sanitizeMpToken(obj.topStyle, MP_STYLE_TOKEN_RE, fallback.topStyle),
    topColor: sanitizeMpToken(obj.topColor, MP_COLOR_TOKEN_RE, fallback.topColor),
    bottomStyle: sanitizeMpToken(obj.bottomStyle, MP_STYLE_TOKEN_RE, fallback.bottomStyle),
    bottomColor: sanitizeMpToken(obj.bottomColor, MP_COLOR_TOKEN_RE, fallback.bottomColor),
    shoeColor: sanitizeMpToken(obj.shoeColor, MP_COLOR_TOKEN_RE, fallback.shoeColor),
    bodyGender,
    bodyHeight,
    bodyBuild,
  };
}

function clampMpRound(
  raw: unknown,
  min: number,
  max: number,
  scale: number,
  fallback: number,
): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  const clamped = Math.max(min, Math.min(max, raw));
  const rounded = Math.round(clamped * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}

function sanitizeMpYaw(raw: unknown, fallback: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  const twoPi = Math.PI * 2;
  let v = raw;
  if (v < -twoPi || v > twoPi) {
    v = ((((v + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  }
  const clamped = Math.max(-twoPi, Math.min(twoPi, v));
  const rounded = Math.round(clamped * 1000) / 1000;
  return rounded === 0 ? 0 : rounded;
}

function sanitizeMpOptionalId(
  raw: unknown,
  re: RegExp,
  fallback: string | null,
): string | null {
  if (raw === null || raw === "") return null;
  if (typeof raw === "string") {
    const cleaned = stripMpControlChars(raw).trim().slice(0, 48);
    return cleaned && re.test(cleaned) ? cleaned : null;
  }
  return fallback;
}

function sanitizeMpPose(
  raw: Record<string, unknown>,
  fallback: Readonly<MultiplayerPose> = DEFAULT_MP_POSE,
): MultiplayerPose {
  const mode: MultiplayerMode =
    raw.mode === "aerial" ? "aerial" : raw.mode === "walk" ? "walk" : fallback.mode;
  const anim: MultiplayerAnim =
    typeof raw.anim === "string" && MP_VALID_ANIMS.has(raw.anim as MultiplayerAnim)
      ? (raw.anim as MultiplayerAnim)
      : fallback.anim;
  const seat =
    typeof raw.seat === "number" && Number.isFinite(raw.seat)
      ? Math.max(0, Math.min(3, Math.trunc(raw.seat)))
      : fallback.seat;

  return {
    mode,
    x: clampMpRound(raw.x, -260, 260, 1000, fallback.x),
    y: clampMpRound(raw.y, -20, 600, 1000, fallback.y),
    z: clampMpRound(raw.z, -260, 260, 1000, fallback.z),
    yaw: sanitizeMpYaw(raw.yaw, fallback.yaw),
    pitch: clampMpRound(raw.pitch, -1.6, 1.6, 1000, fallback.pitch),
    vx: clampMpRound(raw.vx, -25, 25, 100, fallback.vx),
    vz: clampMpRound(raw.vz, -25, 25, 100, fallback.vz),
    anim,
    ride: sanitizeMpOptionalId(raw.ride, MP_RIDE_ID_RE, fallback.ride),
    seat,
    room: sanitizeMpOptionalId(raw.room, MP_ROOM_ID_RE, fallback.room),
  };
}

function toPublicPlayerState(state: MultiplayerSocketAttachment): MultiplayerPlayerState {
  return {
    id: state.id,
    ...(state.uid ? { uid: state.uid } : {}),
    name: state.name,
    ...(state.division ? { division: state.division } : {}),
    ...(state.level ? { level: state.level } : {}),
    appearance: state.appearance,
    mode: state.mode,
    x: state.x,
    y: state.y,
    z: state.z,
    yaw: state.yaw,
    pitch: state.pitch,
    vx: state.vx,
    vz: state.vz,
    anim: state.anim,
    ride: state.ride,
    seat: state.seat,
    room: state.room,
  };
}

interface ClientSession {
  sessionId: string;
  transport: "ws" | "http";
  ws: NodeWebSocket | null;
  verifiedUid: string;
  verifiedEmail: string;
  verifiedName: string;
  role: PlatformRole;
  tokenExpSec: number;
  outbox: unknown[];
  state: MultiplayerSocketAttachment;
  windowStartMs: number;
  windowCount: number;
  lastProfileMs: number;
  lastEmoteMs: number;
  lastChatMs: number;
  lastPollMs: number;
}

export type HttpSyncResult =
  | {
      ok: true;
      sessionId: string;
      messages: unknown[];
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

/**
 * Dual-transport Multiplayer Hub for AI Studio Applets & Cloud Run:
 *  1. Native WebSocket (`/ws`) authenticated via Firebase RS256 ID token.
 *  2. Automatic HTTP `/api/mp` fallback authenticated via `Authorization: Bearer <idToken>`.
 * Both transports bind sessions to verified Firebase identities and enforce worker/admin
 * RBAC and explicit voice channel membership before relaying any WebRTC signaling or state.
 */
export class MultiplayerHub {
  private wss: WebSocketServer;
  private sessions = new Map<string, ClientSession>();
  private wsToSessionId = new Map<NodeWebSocket, string>();
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor() {
    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: MP_MAX_WS_BYTES * 2,
      handleProtocols: (protocols: Set<string>) => {
        if (protocols.has("vaxur-mp")) return "vaxur-mp";
        return false;
      },
    });

    this.wss.on(
      "connection",
      (ws: NodeWebSocket, _req: UpgradeIncomingRequest, caller?: VerifiedCaller) => {
        if (!caller || !caller.ok || !caller.uid) {
          try {
            ws.close(4401, "Unauthorized");
          } catch {
            // ignore
          }
          return;
        }

        const session = this.createSession("ws", ws, caller);
        this.wsToSessionId.set(ws, session.sessionId);

        ws.on("message", (data: Buffer | ArrayBuffer | Buffer[], isBinary: boolean) => {
          const raw = isBinary
            ? Buffer.isBuffer(data)
              ? data.toString("utf8")
              : Buffer.from(data as ArrayBuffer).toString("utf8")
            : String(data);
          if (raw === "ping") {
            if (Math.floor(Date.now() / 1000) >= session.tokenExpSec) {
              this.destroySession(session.sessionId, 4401, "Token expired");
              return;
            }
            this.deliverToSession(session, { type: "pong" });
            return;
          }
          if (Buffer.byteLength(raw, "utf8") > MP_MAX_WS_BYTES) {
            this.destroySession(session.sessionId, 1009, "Message too large");
            return;
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(raw);
          } catch {
            return;
          }
          this.handleClientEvent(session, parsed);
        });

        ws.on("close", () => {
          this.destroySession(session.sessionId);
        });

        ws.on("error", () => {
          this.destroySession(session.sessionId);
        });
      },
    );

    this.cleanupTimer = setInterval(() => {
      this.pruneStaleSessions();
    }, 8_000);
    this.cleanupTimer.unref?.();
  }

  public isMultiplayerUpgradePath(req: UpgradeIncomingRequest): boolean {
    const rawUrl = req.url || "/";
    const pathname = rawUrl.split("?")[0];
    return pathname === "/ws";
  }

  public async handleUpgrade(
    req: UpgradeIncomingRequest,
    socket: UpgradeSocket,
    head: Uint8Array,
  ): Promise<boolean> {
    if (!this.isMultiplayerUpgradePath(req)) {
      return false;
    }
    const rawUrl = req.url || "/";

    const host = req.headers.host || "localhost:3000";
    const proto = req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
    const syntheticReq = new Request(`${proto}://${host}${rawUrl}`, {
      method: req.method || "GET",
      headers: Object.entries(req.headers).reduce<Record<string, string>>((acc, [k, v]) => {
        if (typeof v === "string") acc[k] = v;
        else if (Array.isArray(v)) acc[k] = v.join(", ");
        return acc;
      }, {}),
    });

    const originErr = verifyWebSocketOrigin(syntheticReq);
    if (originErr) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return true;
    }

    const wsToken = extractFirebaseWebSocketToken(req.headers);
    if (!wsToken) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return true;
    }

    const verified = await verifyFirebaseIdToken(wsToken);
    if ((socket as { destroyed?: boolean }).destroyed) {
      return true;
    }
    if (!verified.ok) {
      const statusLine = verified.status === 403 ? "403 Forbidden" : "401 Unauthorized";
      socket.write(`HTTP/1.1 ${statusLine}\r\nConnection: close\r\n\r\n`);
      socket.destroy();
      return true;
    }

    if (this.sessions.size >= 200) {
      const oldest = this.sessions.keys().next().value;
      if (oldest) this.destroySession(oldest, 1000, "Connection rotation");
    }

    this.wss.handleUpgrade(
      req as Parameters<WebSocketServer["handleUpgrade"]>[0],
      socket as Parameters<WebSocketServer["handleUpgrade"]>[1],
      head as Parameters<WebSocketServer["handleUpgrade"]>[2],
      (ws: NodeWebSocket) => {
        this.wss.emit("connection", ws, req, verified);
      },
    );
    return true;
  }

  public handleHttpSync(body: Record<string, unknown>, caller: VerifiedCaller): HttpSyncResult {
    if (!caller || !caller.ok || !caller.uid) {
      return { ok: false, status: 401, error: "Autenticación requerida." };
    }

    const now = Date.now();
    const requestedId =
      typeof body.sessionId === "string" && /^mps-[a-zA-Z0-9_-]{8,48}$/.test(body.sessionId)
        ? body.sessionId
        : "";

    const existing = requestedId ? this.sessions.get(requestedId) : undefined;
    if (existing) {
      if (existing.transport !== "http" || existing.verifiedUid !== caller.uid) {
        return { ok: false, status: 403, error: "La sesión no corresponde a tu identidad." };
      }
    }

    if (body.disconnect === true) {
      if (existing) {
        this.destroySession(existing.sessionId);
      }
      return { ok: true, sessionId: requestedId, messages: [] };
    }

    let session = existing;
    if (!session) {
      if (this.sessions.size >= 200) {
        const oldest = this.sessions.keys().next().value;
        if (oldest) this.destroySession(oldest);
      }
      session = this.createSession("http", null, caller);
    } else {
      session.verifiedEmail = caller.email;
      session.verifiedName = caller.name;
      session.role = caller.role;
      session.tokenExpSec = caller.tokenExpSec;
      this.evictUnauthorizedSessionRooms(session);
    }
    session.lastPollMs = now;

    const events = Array.isArray(body.events) ? body.events.slice(0, 24) : [];
    for (const ev of events) {
      this.handleClientEvent(session, ev);
    }

    const messages = session.outbox.splice(0, session.outbox.length);
    return {
      ok: true,
      sessionId: session.sessionId,
      messages,
    };
  }

  public broadcastWorldEvent(payload: unknown): void {
    for (const session of this.sessions.values()) {
      if (!session.verifiedUid) continue;
      this.deliverToSession(session, payload);
    }
  }

  public dispose(): void {
    clearInterval(this.cleanupTimer);
    for (const sid of [...this.sessions.keys()]) {
      this.destroySession(sid);
    }
    this.wss.close();
  }

  private isSessionWorkerOrAdmin(session: ClientSession): boolean {
    return (
      Boolean(session.verifiedUid) && (session.role === "worker" || session.role === "admin")
    );
  }

  private sanitizeAuthorizedPhysicalRoom(
    session: ClientSession,
    rawRoom: string | null,
  ): string | null {
    if (!rawRoom || !AUTHORIZED_OFFICE_ROOMS.has(rawRoom)) return null;
    if (!this.isSessionWorkerOrAdmin(session)) return null;
    return rawRoom;
  }

  private evictUnauthorizedSessionRooms(session: ClientSession): void {
    if (this.isSessionWorkerOrAdmin(session)) return;

    if (session.state.voiceRoom) {
      const prevVoice = session.state.voiceRoom;
      session.state.voiceRoom = null;
      session.state.voiceScreenSharing = false;
      this.broadcastToAuthorizedVoiceRoomExcept(prevVoice, session.sessionId, {
        type: "mp_voice_signal",
        from: session.state.id,
        fromName: session.state.name,
        room: prevVoice,
        kind: "voice_leave",
      });
    }

    if (session.state.room) {
      session.state.room = null;
      if (session.state.joined) {
        this.broadcastLocalExcept(session.sessionId, {
          type: "mp_pose",
          id: session.state.id,
          mode: session.state.mode,
          x: session.state.x,
          y: session.state.y,
          z: session.state.z,
          yaw: session.state.yaw,
          pitch: session.state.pitch,
          vx: session.state.vx,
          vz: session.state.vz,
          anim: session.state.anim,
          ride: session.state.ride,
          seat: session.state.seat,
          room: null,
        });
      }
    }
  }

  private async handleSessionAuthRefresh(session: ClientSession, rawToken: unknown): Promise<void> {
    if (typeof rawToken !== "string" || !rawToken.trim()) {
      this.destroySession(session.sessionId, 4401, "Invalid refresh token");
      return;
    }
    const verified = await verifyFirebaseIdToken(rawToken);
    if (!this.sessions.has(session.sessionId)) return;
    if (!verified.ok) {
      this.destroySession(session.sessionId, 4401, "Refresh verification failed");
      return;
    }
    if (verified.uid !== session.verifiedUid) {
      this.destroySession(session.sessionId, 4403, "Identity mismatch");
      return;
    }
    session.verifiedEmail = verified.email;
    session.verifiedName = verified.name;
    session.role = verified.role;
    session.tokenExpSec = verified.tokenExpSec;
    this.evictUnauthorizedSessionRooms(session);
  }

  private createSession(
    transport: "ws" | "http",
    ws: NodeWebSocket | null,
    caller: VerifiedCaller,
  ): ClientSession {
    const now = Date.now();
    const sessionId = `mps-${nodeCrypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const playerId = `p-${nodeCrypto.randomUUID().slice(0, 8)}`;
    const defaultName = sanitizeMpName(caller.name, "");
    const session: ClientSession = {
      sessionId,
      transport,
      ws,
      verifiedUid: caller.uid,
      verifiedEmail: caller.email,
      verifiedName: caller.name,
      role: caller.role,
      tokenExpSec: caller.tokenExpSec,
      outbox: [],
      state: {
        id: playerId,
        uid: caller.uid,
        division: "Explorer",
        level: 1,
        joined: false,
        connectedAt: now,
        lastSeenAt: now,
        name: defaultName,
        appearance: { ...DEFAULT_MP_APPEARANCE },
        voiceRoom: null,
        ...DEFAULT_MP_POSE,
      },
      windowStartMs: now,
      windowCount: 0,
      lastProfileMs: 0,
      lastEmoteMs: 0,
      lastChatMs: 0,
      lastPollMs: now,
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  private deliverToSession(session: ClientSession, payload: unknown): void {
    if (session.transport === "ws") {
      if (session.ws && session.ws.readyState === NodeWebSocket.OPEN) {
        try {
          session.ws.send(JSON.stringify(payload));
        } catch {
          // ignore
        }
      }
      return;
    }

    // Coalesce high-frequency pose updates per remote player in HTTP outbox so polling stays tiny
    if (isPlainRecord(payload) && payload.type === "mp_pose" && typeof payload.id === "string") {
      const existingIdx = session.outbox.findIndex(
        (m) => isPlainRecord(m) && m.type === "mp_pose" && m.id === payload.id,
      );
      if (existingIdx >= 0) {
        session.outbox[existingIdx] = payload;
        return;
      }
    }
    if (session.outbox.length >= 160) {
      session.outbox.shift();
    }
    session.outbox.push(payload);
  }

  private broadcastLocalExcept(excludeSessionId: string, payload: MultiplayerServerMessage): void {
    for (const peer of this.sessions.values()) {
      if (peer.sessionId === excludeSessionId) continue;
      if (!peer.state.joined || !peer.verifiedUid) continue;
      this.deliverToSession(peer, payload);
    }
  }

  private broadcastChatExcept(
    sender: ClientSession,
    payload: Extract<MultiplayerServerMessage, { type: "mp_chat" }>,
  ): void {
    const senderRoom = sender.state.room;
    if (senderRoom && (!AUTHORIZED_OFFICE_ROOMS.has(senderRoom) || !this.isSessionWorkerOrAdmin(sender))) {
      return;
    }
    for (const peer of this.sessions.values()) {
      if (peer.sessionId === sender.sessionId) continue;
      if (!peer.state.joined || !peer.verifiedUid) continue;
      if (senderRoom) {
        if (!this.isSessionWorkerOrAdmin(peer) || peer.state.room !== senderRoom) continue;
      } else if (peer.state.room) {
        continue;
      }
      this.deliverToSession(peer, payload);
    }
  }

  private broadcastToAuthorizedVoiceRoomExcept(
    roomId: string,
    excludeSessionId: string,
    payload: MultiplayerServerMessage,
  ): void {
    if (!roomId || !AUTHORIZED_OFFICE_ROOMS.has(roomId)) return;
    for (const peer of this.sessions.values()) {
      if (peer.sessionId === excludeSessionId) continue;
      if (!peer.state.joined || !this.isSessionWorkerOrAdmin(peer)) continue;
      if (peer.state.voiceRoom !== roomId) continue;
      this.deliverToSession(peer, payload);
    }
  }

  private findAuthorizedVoicePeerInRoom(
    roomId: string,
    targetPlayerId: string,
  ): ClientSession | null {
    if (!roomId || !AUTHORIZED_OFFICE_ROOMS.has(roomId) || !targetPlayerId) return null;
    for (const peer of this.sessions.values()) {
      if (!peer.state.joined || !this.isSessionWorkerOrAdmin(peer)) continue;
      if (peer.state.voiceRoom !== roomId) continue;
      if (peer.state.id === targetPlayerId) return peer;
    }
    return null;
  }

  private collectLocalPeers(nowMs: number, excludeSessionId: string): MultiplayerPlayerState[] {
    const out: MultiplayerPlayerState[] = [];
    for (const peer of this.sessions.values()) {
      if (peer.sessionId === excludeSessionId) continue;
      if (!peer.state.joined || !peer.verifiedUid) continue;
      if (nowMs - peer.state.lastSeenAt > MP_STALE_TIMEOUT_MS) continue;
      out.push(toPublicPlayerState(peer.state));
    }
    return out;
  }

  private applyLocalHello(session: ClientSession, parsed: Record<string, unknown>): void {
    if (!session.verifiedUid) return;
    const now = Date.now();
    const rawAppObj = isPlainRecord(parsed.appearance)
      ? parsed.appearance
      : typeof parsed.skin === "string"
        ? parsed
        : undefined;
    const rawAppName = rawAppObj ? rawAppObj.name : undefined;
    const nameSource = parsed.name !== undefined ? parsed.name : rawAppName;
    const rawPose = sanitizeMpPose(parsed, session.state);
    const nextPose: MultiplayerPose = {
      ...rawPose,
      room: this.sanitizeAuthorizedPhysicalRoom(session, rawPose.room),
    };

    session.state = {
      ...session.state,
      joined: true,
      lastSeenAt: now,
      uid: session.verifiedUid,
      division: sanitizeMpDivision(parsed.division, session.state.division || "Explorer"),
      level: sanitizeMpLevel(parsed.level, session.state.level || 1),
      name: sanitizeMpName(nameSource, session.state.name || sanitizeMpName(session.verifiedName, "Explorer")),
      appearance: sanitizeMpAppearance(rawAppObj, session.state.appearance),
      ...nextPose,
    };

    const peers = this.collectLocalPeers(now, session.sessionId);
    const onlineCount = peers.length + 1;
    const welcome: MultiplayerServerMessage = {
      type: "mp_welcome",
      selfId: session.state.id,
      onlineCount,
      players: peers,
    };
    this.deliverToSession(session, welcome);
    this.broadcastLocalExcept(session.sessionId, {
      type: "mp_join",
      onlineCount,
      player: toPublicPlayerState(session.state),
    });
  }

  private handleClientEvent(session: ClientSession, rawEvent: unknown): void {
    if (!isPlainRecord(rawEvent) || typeof rawEvent.t !== "string") return;
    if (!session.verifiedUid) return;
    const now = Date.now();

    const t = rawEvent.t;
    if (t === "auth") {
      if (session.transport === "ws") {
        void this.handleSessionAuthRefresh(session, rawEvent.idToken);
      }
      return;
    }

    if (Math.floor(now / 1000) >= session.tokenExpSec) {
      this.destroySession(session.sessionId, 4401, "Token expired");
      return;
    }

    if (now - session.windowStartMs >= MP_POSE_WINDOW_MS) {
      session.windowStartMs = now;
      session.windowCount = 0;
    }
    session.windowCount += 1;
    if (session.windowCount > MP_MAX_POSES_PER_WINDOW) return;

    if (t === "hello") {
      this.applyLocalHello(session, rawEvent);
      return;
    }

    if (t === "pose") {
      const prevRoom = session.state.room;
      const rawPose = sanitizeMpPose(rawEvent, session.state);
      const nextPose: MultiplayerPose = {
        ...rawPose,
        room: this.sanitizeAuthorizedPhysicalRoom(session, rawPose.room),
      };
      session.state = { ...session.state, ...nextPose, uid: session.verifiedUid, lastSeenAt: now };
      if (session.state.joined) {
        if (prevRoom && prevRoom !== nextPose.room && session.state.voiceRoom === prevRoom) {
          session.state.voiceRoom = null;
          session.state.voiceScreenSharing = false;
          this.broadcastToAuthorizedVoiceRoomExcept(prevRoom, session.sessionId, {
            type: "mp_voice_signal",
            from: session.state.id,
            fromName: session.state.name,
            room: prevRoom,
            kind: "voice_leave",
          });
        }
        this.broadcastLocalExcept(session.sessionId, {
          type: "mp_pose",
          id: session.state.id,
          ...nextPose,
        });
      }
      return;
    }

    if (t === "voice_signal") {
      if (!session.state.joined || !this.isSessionWorkerOrAdmin(session)) return;
      const reqRoom = sanitizeMpOptionalId(rawEvent.room, MP_ROOM_ID_RE, null);
      if (!reqRoom || !AUTHORIZED_OFFICE_ROOMS.has(reqRoom)) return;
      if (
        typeof rawEvent.kind !== "string" ||
        !MP_VALID_VOICE_SIGNALS.has(rawEvent.kind as VoiceSignalKind)
      ) {
        return;
      }
      const kind = rawEvent.kind as VoiceSignalKind;

      let safePayload: unknown = undefined;
      if (rawEvent.payload !== undefined) {
        try {
          const encoded = JSON.stringify(rawEvent.payload);
          if (!encoded || encoded.length > 16_384) return;
          safePayload = rawEvent.payload;
        } catch {
          return;
        }
      }

      if (kind === "voice_join") {
        const prevVoice = session.state.voiceRoom;
        if (prevVoice && prevVoice !== reqRoom) {
          this.broadcastToAuthorizedVoiceRoomExcept(prevVoice, session.sessionId, {
            type: "mp_voice_signal",
            from: session.state.id,
            fromName: session.state.name,
            room: prevVoice,
            kind: "voice_leave",
          });
        }
        session.state.voiceRoom = reqRoom;
        session.state.lastSeenAt = now;
        this.broadcastToAuthorizedVoiceRoomExcept(reqRoom, session.sessionId, {
          type: "mp_voice_signal",
          from: session.state.id,
          fromName: session.state.name,
          room: reqRoom,
          kind: "voice_join",
        });
        return;
      }

      if (kind === "voice_leave") {
        if (session.state.voiceRoom !== reqRoom) return;
        session.state.voiceRoom = null;
        session.state.voiceScreenSharing = false;
        session.state.lastSeenAt = now;
        this.broadcastToAuthorizedVoiceRoomExcept(reqRoom, session.sessionId, {
          type: "mp_voice_signal",
          from: session.state.id,
          fromName: session.state.name,
          room: reqRoom,
          kind: "voice_leave",
        });
        return;
      }

      // offer / answer / ice require active authorized membership in reqRoom by both sender and recipient
      if (session.state.voiceRoom !== reqRoom) return;
      if (typeof rawEvent.to !== "string" || !rawEvent.to.trim()) return;
      const target = this.findAuthorizedVoicePeerInRoom(reqRoom, rawEvent.to.trim().slice(0, 32));
      if (!target || target.sessionId === session.sessionId) return;

      session.state.lastSeenAt = now;
      this.deliverToSession(target, {
        type: "mp_voice_signal",
        from: session.state.id,
        fromName: session.state.name,
        room: reqRoom,
        kind,
        ...(safePayload !== undefined ? { payload: safePayload } : {}),
      });
      return;
    }

    if (t === "voice_state") {
      if (!session.state.joined || !this.isSessionWorkerOrAdmin(session)) return;
      const reqRoom = sanitizeMpOptionalId(rawEvent.room, MP_ROOM_ID_RE, null);
      if (!reqRoom || !AUTHORIZED_OFFICE_ROOMS.has(reqRoom)) return;
      if (session.state.voiceRoom !== reqRoom) return;

      session.state.lastSeenAt = now;
      session.state.voiceMuted = Boolean(rawEvent.muted);
      session.state.voiceDeafened = Boolean(rawEvent.deafened);
      session.state.voiceSpeaking = Boolean(rawEvent.speaking);
      session.state.voiceScreenSharing = Boolean(rawEvent.screenSharing);
      this.broadcastToAuthorizedVoiceRoomExcept(reqRoom, session.sessionId, {
        type: "mp_voice_state",
        id: session.state.id,
        name: session.state.name,
        room: reqRoom,
        muted: Boolean(rawEvent.muted),
        deafened: Boolean(rawEvent.deafened),
        speaking: Boolean(rawEvent.speaking),
        screenSharing: Boolean(rawEvent.screenSharing),
      });
      return;
    }

    if (t === "profile") {
      if (now - session.lastProfileMs < MP_MIN_PROFILE_INTERVAL_MS) return;
      session.lastProfileMs = now;
      const rawAppObj = isPlainRecord(rawEvent.appearance)
        ? rawEvent.appearance
        : typeof rawEvent.skin === "string"
          ? rawEvent
          : undefined;
      const rawAppName = rawAppObj ? rawAppObj.name : undefined;
      const nameSource = rawEvent.name !== undefined ? rawEvent.name : rawAppName;
      const nextName =
        nameSource !== undefined ? sanitizeMpName(nameSource, session.state.name) : session.state.name;
      const nextAppearance =
        rawAppObj !== undefined
          ? sanitizeMpAppearance(rawAppObj, session.state.appearance)
          : session.state.appearance;
      const nextDivision = sanitizeMpDivision(rawEvent.division, session.state.division || "Explorer");
      const nextLevel = sanitizeMpLevel(rawEvent.level, session.state.level || 1);

      session.state = {
        ...session.state,
        uid: session.verifiedUid,
        division: nextDivision,
        level: nextLevel,
        name: nextName,
        appearance: nextAppearance,
        lastSeenAt: now,
      };
      if (session.state.joined) {
        this.broadcastLocalExcept(session.sessionId, {
          type: "mp_profile",
          id: session.state.id,
          uid: session.verifiedUid,
          name: nextName,
          division: nextDivision,
          level: nextLevel,
          appearance: nextAppearance,
        });
      }
      return;
    }

    if (t === "chat") {
      if (now - session.lastChatMs < MP_MIN_CHAT_INTERVAL_MS) return;
      const text = sanitizeMpChatText(rawEvent.text);
      if (!text) return;
      session.lastChatMs = now;
      session.state.lastSeenAt = now;
      if (session.state.joined) {
        this.broadcastChatExcept(session, {
          type: "mp_chat",
          id: session.state.id,
          uid: session.verifiedUid,
          name: session.state.name || "Explorer",
          text,
          room: session.state.room,
          ts: now,
        });
      }
      return;
    }

    if (t === "emote") {
      if (
        typeof rawEvent.kind !== "string" ||
        !MP_VALID_EMOTES.has(rawEvent.kind as MultiplayerEmoteKind)
      ) {
        return;
      }
      if (now - session.lastEmoteMs < MP_MIN_EMOTE_INTERVAL_MS) return;
      session.lastEmoteMs = now;
      session.state.lastSeenAt = now;

      if (session.state.joined) {
        this.broadcastLocalExcept(session.sessionId, {
          type: "mp_emote",
          id: session.state.id,
          kind: rawEvent.kind as MultiplayerEmoteKind,
        });
      }
    }
  }

  private pruneStaleSessions(): void {
    const now = Date.now();
    const nowSec = Math.floor(now / 1000);
    for (const [sid, session] of this.sessions.entries()) {
      if (nowSec >= session.tokenExpSec) {
        this.destroySession(sid, 4401, "Token expired");
        continue;
      }
      if (session.transport === "http" && now - session.lastPollMs > MP_HTTP_SESSION_TTL_MS) {
        this.destroySession(sid);
      }
    }
  }

  private destroySession(sessionId: string, code = 1000, reason = ""): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    this.sessions.delete(sessionId);

    if (session.ws) {
      this.wsToSessionId.delete(session.ws);
      try {
        session.ws.close(code, reason);
      } catch {
        // ignore
      }
    }

    if (session.state.joined) {
      if (session.state.voiceRoom && this.isSessionWorkerOrAdmin(session)) {
        this.broadcastToAuthorizedVoiceRoomExcept(session.state.voiceRoom, sessionId, {
          type: "mp_voice_signal",
          from: session.state.id,
          fromName: session.state.name,
          room: session.state.voiceRoom,
          kind: "voice_leave",
        });
      }
      const remaining = this.collectLocalPeers(Date.now(), sessionId);
      this.broadcastLocalExcept(sessionId, {
        type: "mp_leave",
        id: session.state.id,
        onlineCount: remaining.length,
      });
    }
  }
}
