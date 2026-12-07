// VAXUR HUB — Primary Web Hub & Discord/Forum Workspace Portal
// Makes information, sections, conversational spaces, task control, GitHub, Linear,
// voice rooms, and VAXUR Meet immediately accessible — with the 3D Virtual World as an extra mode.

import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { CAMPUS_SECTIONS, CAMPUS_SECTION_BY_ID, getAllCampusConfigs } from "./campus_config.js";
import {
  OFFICE_LABELS,
  addTaskTrackedSeconds,
  db,
  fetchMyWorkSessions,
  getAuthIdToken,
  sendRoomChatMessage,
  startWorkSession,
  subscribeOfficeTasks,
  subscribeRoomChatMessages,
  updateLivePresence,
  updateWorkSessionProgress,
  upsertWorkTask,
} from "./firebase_profile.js";
import { PILLAR_META } from "./vaxur_stations.js";
import { formatDuration, formatShortDuration } from "./workspace_ui.js";

const OFFICE_IDS = CAMPUS_SECTIONS.map((s) => s.id);

const ICONS = Object.freeze({
  world: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.8 12h18.4"/><path d="M12 2.5a14.5 14.5 0 0 1 0 19"/><path d="M12 2.5a14.5 14.5 0 0 0 0 19"/></svg>`,
  spaces: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="8.5" x2="16" y2="8.5"/><line x1="8" y1="12.5" x2="13" y2="12.5"/></svg>`,
  tasks: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M8 12l2.6 2.6L16.2 9"/></svg>`,
  github: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.59 2 12.253c0 4.53 2.865 8.373 6.839 9.73.5.094.682-.222.682-.493 0-.243-.009-.887-.014-1.74-2.782.619-3.369-1.372-3.369-1.372-.455-1.183-1.11-1.498-1.11-1.498-.908-.636.069-.623.069-.623 1.003.072 1.531 1.056 1.531 1.056.892 1.566 2.341 1.114 2.91.852.091-.663.35-1.115.636-1.371-2.221-.259-4.555-1.138-4.555-5.066 0-1.119.389-2.033 1.029-2.75-.103-.259-.446-1.303.098-2.716 0 0 .84-.276 2.75 1.05A9.35 9.35 0 0 1 12 6.844c.85.004 1.705.118 2.504.345 1.909-1.326 2.748-1.05 2.748-1.05.546 1.413.203 2.457.1 2.716.64.717 1.028 1.631 1.028 2.75 0 3.938-2.338 4.804-4.566 5.058.359.317.679.944.679 1.903 0 1.374-.012 2.482-.012 2.819 0 .274.18.592.688.492C19.138 20.622 22 16.78 22 12.253 22 6.59 17.523 2 12 2z"/></svg>`,
  linear: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.57 14.37a9.78 9.78 0 0 0 7.06 7.06L2.57 14.37Zm-.56-3.17 10.79 10.79c.6-.07 1.18-.19 1.74-.35L2.36 9.46c-.16.56-.28 1.14-.35 1.74Zm1.19-3.57 13.17 13.17c.49-.26.95-.56 1.39-.89L4.09 6.24c-.33.44-.63.9-.89 1.39Zm2.22-2.71 13.66 13.66A9.79 9.79 0 0 0 5.42 4.92Z"/></svg>`,
  profile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
  admin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>`,
  micOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/><line x1="3" y1="3" x2="21" y2="21"/></svg>`,
  headphones: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>`,
  headphonesOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/><line x1="3" y1="3" x2="21" y2="21"/></svg>`,
  meet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="13.5" height="12" rx="1.5"/><path d="M16 10l5.5-3v10L16 14"/></svg>`,
  channels: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="16" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`,
  send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
  volume: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  screen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><path d="m9 10 3-3 3 3"/><line x1="12" y1="7" x2="12" y2="13"/></svg>`,
  screenOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="3" y1="3" x2="21" y2="21"/></svg>`,
  fullscreen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`,
  phoneOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" y1="2" x2="2" y2="22"/></svg>`,
  chatPanel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
});

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const VAXUR_DIVISION_SUBS = Object.freeze({
  "c-vaxur-studio": "INFRAESTRUCTURA Y WEB",
  "c-vaxur-ai": "SISTEMAS AUTÓNOMOS Y AGENTES",
  "c-vaxur-innova": "LABORATORIO I+D Y PAPERS",
  "c-vaxur-numbers": "ANALÍTICA MASIVA Y CUÁNTICA",
});

function formatMadridClock() {
  try {
    return new Intl.DateTimeFormat("es-ES", {
      timeZone: "Europe/Madrid",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return formatTimeHHMM(Date.now());
  }
}

function formatTimeHHMM(ms) {
  if (!ms) return "";
  try {
    return new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatShortDate(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
}

function statusLabelEs(status) {
  if (status === "done") return "Hecha";
  if (status === "in_progress") return "En curso";
  return "Por hacer";
}

function nextFirestoreStatus(status) {
  if (status === "todo") return "in_progress";
  if (status === "in_progress") return "done";
  return "todo";
}

export function createVaxurHubController({
  rootEl,
  getUser,
  getProfile,
  getRoleLabel,
  isAuthorizedFn,
  isAdminFn,
  getDirectoryProfiles,
  getOnlineCount,
  getCampusConfigs,
  getGitHubOverview,
  refreshGitHubOverview,
  getVoiceRoomPeers,
  voiceManager,
  onEnterWorld,
  onOpenProfile,
  onOpenTeamDrawer,
  onOpenDirectChat,
  onOpenMeetingHall,
  onOpenStationConsole,
  onOpenOrbitalGithub,
  onOpenAdmin,
  onRouteChange,
  onOpenChange,
  showToast,
} = {}) {
  if (!rootEl) {
    return {
      isOpen: () => false,
      open: () => {},
      close: () => {},
      setAuthenticatedUser: () => {},
      handleVoiceSnapshot: () => {},
      notifyExternalStateChange: () => {},
      finalizeActiveTimer: async () => {},
    };
  }

  let openState = false;
  let activeView = "home"; // "home" | "spaces" | "tasks" | "github" | "linear"
  let activeSpaceId = "global"; // "global" | "c-vaxur-studio" | "c-vaxur-ai" | "c-vaxur-innova" | "c-vaxur-numbers" | "meet"
  let activeSpaceTab = "chat"; // "chat" | "voice" | "info" | "tasks" | "members"
  let mobileDrawerOpen = false;
  let voiceSideChatOpen = typeof window === "undefined" ? true : window.innerWidth >= 1024;
  let selectedScreenPeerId = "";
  let lastScreenStageSig = "";

  // Task center filters & creation draft
  let taskSourceFilter = "all"; // "all" | "firestore" | "github" | "linear"
  let taskOfficeFilter = "all"; // "all" | officeId
  let taskStatusFilter = "pending"; // "pending" | "in_progress" | "done" | "all"
  let taskSearchQuery = "";
  let newTaskOfficeId = "c-vaxur-studio";
  let newTaskTitle = "";
  let creatingTask = false;

  // GitHub subview state
  let ghTab = "issues"; // "issues" | "repos" | "activity"
  let ghRepoFilter = "all";
  let ghSearchQuery = "";
  let ghBusyKey = "";
  let ghRefreshing = false;

  // Linear subview state
  let linearTab = "mine"; // "mine" | "all" | "cycles"
  let linearSearchQuery = "";
  let linearOverview = null;
  let linearLoading = false;
  let linearLastFetchMs = 0;
  let linearBusyKey = "";
  let linearCommentTargetId = "";
  let linearCommentDraft = "";

  // Live Firestore state
  let myUid = null;
  let officeTasksByRoom = new Map();
  let officeTaskUnsubs = [];
  let unsubSpaceChat = null;
  let subscribedChatRoomId = null;
  let spaceChatMessages = [];
  let sendingChat = false;
  let unsubOpenMeetings = null;
  let openMeetingRooms = [];
  let mySessions = [];
  let voiceSnapshot = voiceManager?.getSnapshot?.() || null;

  // Active Focus Timer (works directly from Hub without needing a 3D desk!)
  let activeTimerTask = null; // { id, externalKey, title, source, officeId }
  let activeSessionId = null;
  let timerStartedAtMs = 0;
  let timerFlushedSec = 0;
  let timerTickHandle = null;
  let timerFlushHandle = null;

  // Prevent keyboard shortcuts from leaking to the 3D world while typing inside Hub
  rootEl.addEventListener("keydown", (e) => {
    if (openState) e.stopPropagation();
  });
  rootEl.addEventListener("keyup", (e) => {
    if (openState) e.stopPropagation();
  });

  function syncBodyFlag() {
    if (openState) {
      document.body.dataset.hubOpen = "1";
    } else {
      delete document.body.dataset.hubOpen;
    }
  }

  async function authedFetch(url, options = {}) {
    const token = await getAuthIdToken();
    if (!token) {
      return { ok: false, status: 401, data: { ok: false, error: "Inicia sesión para conectar." } };
    }
    const headers = {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
      "x-meadow-client": "1",
    };
    const res = await fetch(url, { ...options, headers, cache: "no-store" });
    const data = await res.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor." }));
    return { ok: res.ok, status: res.status, data };
  }

  // ── Live Subscriptions ─────────────────────────────────────────────────────
  function clearOfficeTaskListeners() {
    for (const u of officeTaskUnsubs) {
      try {
        u?.();
      } catch {
        // ignore
      }
    }
    officeTaskUnsubs = [];
    officeTasksByRoom.clear();
  }

  function ensureOfficeTaskListeners() {
    clearOfficeTaskListeners();
    if (!myUid || !isAuthorizedFn?.()) return;
    for (const officeId of OFFICE_IDS) {
      const unsub = subscribeOfficeTasks(officeId, (tasks) => {
        officeTasksByRoom.set(officeId, Array.isArray(tasks) ? tasks : []);
        if (openState && (activeView === "home" || activeView === "tasks" || (activeView === "spaces" && activeSpaceTab === "tasks"))) {
          scheduleSoftRefresh();
        }
      });
      officeTaskUnsubs.push(unsub);
    }
  }

  function clearOpenMeetingsListener() {
    if (unsubOpenMeetings) {
      try {
        unsubOpenMeetings();
      } catch {
        // ignore
      }
      unsubOpenMeetings = null;
    }
    openMeetingRooms = [];
  }

  function ensureOpenMeetingsListener() {
    clearOpenMeetingsListener();
    if (!myUid) return;
    try {
      const q = query(collection(db, "meetingRooms"), where("status", "==", "open"), limit(24));
      unsubOpenMeetings = onSnapshot(
        q,
        (snap) => {
          const rows = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() || {};
            rows.push({
              id: docSnap.id,
              code: String(d.code || docSnap.id),
              title: String(d.title || `Sala ${d.code || docSnap.id}`),
              hostName: String(d.hostName || "VAXUR"),
              participantCount: Number(d.participantCount) || 0,
              createdAtMs: Number(d.createdAtMs) || 0,
              hasPassword: Boolean(d.passwordHash),
            });
          });
          rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
          openMeetingRooms = rows;
          if (openState && activeView === "spaces") {
            scheduleSoftRefresh();
          }
        },
        () => {
          // Graceful if meetingRooms rules aren't deployed yet
        },
      );
    } catch {
      // ignore
    }
  }

  function clearSpaceChatListener() {
    if (unsubSpaceChat) {
      try {
        unsubSpaceChat();
      } catch {
        // ignore
      }
      unsubSpaceChat = null;
    }
    subscribedChatRoomId = null;
    spaceChatMessages = [];
  }

  function syncSpaceChatListener() {
    if (!openState || activeView !== "spaces" || activeSpaceId === "meet") {
      clearSpaceChatListener();
      return;
    }
    const targetRoom = activeSpaceId === "global" ? "global" : OFFICE_IDS.includes(activeSpaceId) ? activeSpaceId : "global";
    const canReadRoom = targetRoom === "global" || Boolean(isAuthorizedFn?.());
    if (!myUid || !canReadRoom) {
      clearSpaceChatListener();
      return;
    }
    if (subscribedChatRoomId === targetRoom && unsubSpaceChat) {
      return;
    }
    clearSpaceChatListener();
    subscribedChatRoomId = targetRoom;
    unsubSpaceChat = subscribeRoomChatMessages(targetRoom, (msgs) => {
      if (subscribedChatRoomId !== targetRoom) return;
      spaceChatMessages = Array.isArray(msgs) ? msgs : [];
      patchChatLogOnly();
    });
  }

  // ── Linear & GitHub Real API Loaders ───────────────────────────────────────
  async function refreshLinearData({ silent = false } = {}) {
    if (!isAuthorizedFn?.()) {
      linearOverview = null;
      return null;
    }
    if (linearLoading) return linearOverview;
    linearLoading = true;
    if (openState && !silent && (activeView === "linear" || activeView === "tasks")) {
      render();
    }
    try {
      const div = encodeURIComponent(getProfile?.()?.division || "");
      const res = await authedFetch(`/api/integrations/linear/overview?division=${div}`);
      if (res.data && typeof res.data === "object") {
        linearOverview = res.data;
        linearLastFetchMs = Date.now();
      }
      if (!res.ok && !silent && res.data?.error) {
        showToast?.(res.data.error, 3200);
      }
      return linearOverview;
    } catch {
      if (!silent) showToast?.("No se pudo consultar Linear.", 2800);
      return linearOverview;
    } finally {
      linearLoading = false;
      if (openState && (activeView === "linear" || activeView === "tasks" || activeView === "home" || activeView === "spaces")) {
        scheduleSoftRefresh();
      }
    }
  }

  async function refreshGitHubData({ silent = false } = {}) {
    if (!isAuthorizedFn?.() || ghRefreshing) return getGitHubOverview?.() || null;
    ghRefreshing = true;
    if (openState && !silent && activeView === "github") render();
    try {
      return await refreshGitHubOverview?.({ silent });
    } finally {
      ghRefreshing = false;
      if (openState) scheduleSoftRefresh();
    }
  }

  async function refreshMySessions() {
    if (!myUid || !isAuthorizedFn?.()) {
      mySessions = [];
      return;
    }
    try {
      mySessions = await fetchMyWorkSessions(myUid);
      if (openState && (activeView === "tasks" || activeView === "home")) {
        scheduleSoftRefresh();
      }
    } catch {
      // ignore
    }
  }

  // ── Focus Work Timer (Hub Mode) ────────────────────────────────────────────
  function clearTimerLoops() {
    if (timerTickHandle) {
      clearInterval(timerTickHandle);
      timerTickHandle = null;
    }
    if (timerFlushHandle) {
      clearInterval(timerFlushHandle);
      timerFlushHandle = null;
    }
  }

  async function flushTimerProgress(final = false) {
    if (!activeTimerTask || !timerStartedAtMs) return;
    const elapsed = Math.max(0, Math.floor((Date.now() - timerStartedAtMs) / 1000));
    const delta = Math.max(0, elapsed - timerFlushedSec);
    if (delta <= 0 && !final) return;
    timerFlushedSec = elapsed;
    if (activeSessionId) {
      await updateWorkSessionProgress(activeSessionId, elapsed, Date.now());
    }
    if (delta > 0 && activeTimerTask.source === "firestore" && activeTimerTask.id) {
      await addTaskTrackedSeconds(activeTimerTask.id, delta);
    }
  }

  async function finalizeActiveTimer({ silent = false } = {}) {
    clearTimerLoops();
    if (!activeTimerTask) return;
    const endedTitle = activeTimerTask.title;
    await flushTimerProgress(true);
    activeTimerTask = null;
    activeSessionId = null;
    timerStartedAtMs = 0;
    timerFlushedSec = 0;
    const profile = getProfile?.();
    if (profile) {
      void updateLivePresence(profile, {
        activeTaskId: "",
        activeTaskKey: "",
        activeTaskTitle: "",
        activeTaskSource: "",
        workingSinceMs: 0,
      });
    }
    void refreshMySessions();
    if (!silent) {
      showToast?.(`Sesión guardada · ${endedTitle}`, 2400);
    }
    if (openState) render();
  }

  async function startFocusTimerOnTask(task) {
    if (!task || !task.title) return;
    if (!isAuthorizedFn?.()) {
      showToast?.("El control de tiempo está disponible para Workers y Admins.", 3000);
      return;
    }
    if (activeTimerTask && activeTimerTask.id === task.id) {
      await finalizeActiveTimer();
      return;
    }
    if (activeTimerTask) {
      await finalizeActiveTimer({ silent: true });
    }
    const officeId = OFFICE_IDS.includes(task.officeId) ? task.officeId : "c-vaxur-studio";
    activeTimerTask = {
      id: task.id || `hub-${Date.now()}`,
      externalKey: task.externalKey || "VXR",
      title: task.title,
      source: task.source || "firestore",
      officeId,
    };
    timerStartedAtMs = Date.now();
    timerFlushedSec = 0;

    const session = await startWorkSession({
      officeId,
      deskId: "hub-workspace",
      taskId: activeTimerTask.id,
      taskKey: activeTimerTask.externalKey,
      taskTitle: activeTimerTask.title,
      source: activeTimerTask.source,
    });
    activeSessionId = session?.id || null;

    const profile = getProfile?.();
    if (profile) {
      void updateLivePresence(profile, {
        online: true,
        currentRoomId: officeId,
        activeTaskId: activeTimerTask.id,
        activeTaskKey: activeTimerTask.externalKey,
        activeTaskTitle: activeTimerTask.title,
        activeTaskSource: activeTimerTask.source,
        workingSinceMs: timerStartedAtMs,
      });
    }

    timerTickHandle = setInterval(() => {
      patchTimerBarOnly();
    }, 1000);
    timerFlushHandle = setInterval(() => {
      void flushTimerProgress(false);
    }, 20_000);

    showToast?.(`Cronómetro iniciado · ${activeTimerTask.title}`, 2400);
    if (openState) render();
  }

  // ── Unified Task Aggregator ────────────────────────────────────────────────
  function buildUnifiedTasks() {
    const items = [];
    const seenKeys = new Set();

    // 1. Firestore office tasks (real-time)
    for (const officeId of OFFICE_IDS) {
      const list = officeTasksByRoom.get(officeId) || [];
      for (const t of list) {
        const status = t.status === "done" ? "done" : t.status === "in_progress" ? "in_progress" : "todo";
        items.push({
          uidKey: `fs:${t.id}`,
          id: t.id,
          source: t.source || "firestore",
          origin: "firestore",
          externalKey: t.externalKey || "HQ",
          title: t.title || "Tarea sin título",
          officeId,
          officeLabel: OFFICE_LABELS[officeId] || officeId,
          status,
          isPending: status !== "done",
          totalSeconds: Number(t.totalSeconds) || 0,
          url: t.githubUrl || t.linearUrl || "",
          repo: t.githubRepo || "",
          labels: [],
          assigneeText: "",
          updatedAt: "",
        });
        if (t.externalKey) seenKeys.add(String(t.externalKey).toLowerCase());
      }
    }

    // 2. Real GitHub Issues from Estación GitHub
    const gh = getGitHubOverview?.();
    if (gh?.ok && gh.configured && Array.isArray(gh.issues)) {
      for (const issue of gh.issues) {
        const status = issue.isPending ? "todo" : "done";
        items.push({
          uidKey: `gh:${issue.id}`,
          id: String(issue.id),
          source: "github",
          origin: "github",
          externalKey: `${issue.repo} ${issue.identifier}`,
          shortKey: issue.identifier,
          repo: issue.repo,
          issueNumber: issue.number,
          title: issue.title || "Issue GitHub",
          officeId: issue.officeId || "",
          officeLabel: issue.officeLabel || "GitHub",
          status,
          isPending: Boolean(issue.isPending),
          totalSeconds: 0,
          url: issue.htmlUrl || "",
          labels: issue.labels || [],
          assigneeText: issue.assignees?.length ? `@${issue.assignees.join(", @")}` : "",
          updatedAt: issue.updatedAt || "",
        });
      }
    }

    // 3. Real Linear Issues from /api/integrations/linear/overview
    if (linearOverview?.ok && linearOverview.configured && Array.isArray(linearOverview.issues)) {
      for (const li of linearOverview.issues) {
        const status = !li.isPending
          ? "done"
          : li.stateType === "started"
            ? "in_progress"
            : "todo";
        items.push({
          uidKey: `lin:${li.id}`,
          id: String(li.id),
          source: "linear",
          origin: "linear",
          externalKey: li.identifier || "LIN",
          title: li.title || "Issue Linear",
          officeId: li.officeId || "",
          officeLabel: li.officeLabel || li.teamName || "Linear",
          status,
          isPending: Boolean(li.isPending),
          isAssignedToMe: Boolean(li.isAssignedToMe),
          stateId: li.stateId,
          stateName: li.stateName,
          stateColor: li.stateColor,
          teamId: li.teamId,
          priorityLabel: li.priorityLabel,
          totalSeconds: 0,
          url: li.url || "",
          labels: li.labels || [],
          assigneeText: li.assigneeName || "",
          updatedAt: li.updatedAt || "",
        });
      }
    }

    return items;
  }

  function getTotalTrackedSecondsToday() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const cutoff = startOfDay.getTime();
    let total = 0;
    for (const s of mySessions) {
      if ((Number(s.startedAtMs) || 0) >= cutoff) {
        total += Number(s.durationSec) || 0;
      }
    }
    if (activeTimerTask && timerStartedAtMs) {
      total += Math.max(0, Math.floor((Date.now() - timerStartedAtMs) / 1000) - timerFlushedSec);
    }
    return total;
  }

  // ── Mutations (GitHub, Linear, Firestore Tasks, Chat) ──────────────────────
  async function handleToggleGitHubIssue(repo, issueNumber, nextState, busyKey) {
    if (!repo || !issueNumber || ghBusyKey) return;
    ghBusyKey = busyKey;
    render();
    try {
      const res = await authedFetch("/api/integrations/github/issue-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, issueNumber: Number(issueNumber), state: nextState }),
      });
      if (res.ok && res.data?.ok) {
        showToast?.(
          nextState === "closed"
            ? `Issue #${issueNumber} cerrado en GitHub`
            : `Issue #${issueNumber} reabierto en GitHub`,
          2600,
        );
        await refreshGitHubData({ silent: true });
      } else {
        showToast?.(res.data?.error || "No se pudo actualizar el issue en GitHub.", 3000);
      }
    } finally {
      ghBusyKey = "";
      if (openState) render();
    }
  }

  async function handleUpdateLinearState(issueId, stateId) {
    if (!issueId || !stateId || linearBusyKey) return;
    linearBusyKey = issueId;
    render();
    try {
      const res = await authedFetch("/api/integrations/linear/issue-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issueId, stateId }),
      });
      if (res.ok && res.data?.ok) {
        showToast?.("Estado actualizado en Linear", 2400);
        await refreshLinearData({ silent: true });
      } else {
        showToast?.(res.data?.error || "No se pudo actualizar el estado en Linear.", 3000);
      }
    } finally {
      linearBusyKey = "";
      if (openState) render();
    }
  }

  async function handleAddLinearComment(issueId, body) {
    const clean = String(body || "").trim();
    if (!issueId || !clean || linearBusyKey) return;
    linearBusyKey = `cmt:${issueId}`;
    render();
    try {
      const res = await authedFetch("/api/integrations/linear/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issueId, body: clean }),
      });
      if (res.ok && res.data?.ok) {
        linearCommentDraft = "";
        linearCommentTargetId = "";
        showToast?.("Comentario publicado en Linear", 2400);
      } else {
        showToast?.(res.data?.error || "No se pudo publicar el comentario.", 3000);
      }
    } finally {
      linearBusyKey = "";
      if (openState) render();
    }
  }

  async function handleCycleFirestoreTask(taskId, officeId, currentStatus, title, externalKey) {
    if (!isAuthorizedFn?.()) {
      showToast?.("Solo Workers y Admins pueden actualizar tareas.", 2800);
      return;
    }
    const nextStatus = nextFirestoreStatus(currentStatus);
    const res = await upsertWorkTask({
      taskId,
      officeId,
      title,
      externalKey,
      source: "firestore",
      status: nextStatus,
    });
    if (res) {
      showToast?.(`Tarea marcada como: ${statusLabelEs(nextStatus)}`, 2000);
    } else {
      showToast?.("No se pudo actualizar la tarea.", 2600);
    }
  }

  async function handleCreateFirestoreTask(officeId, titleText) {
    const clean = String(titleText || "").trim();
    if (!clean || creatingTask) return;
    if (!isAuthorizedFn?.()) {
      showToast?.("Solo Workers y Admins pueden crear tareas.", 2800);
      return;
    }
    const safeOffice = OFFICE_IDS.includes(officeId) ? officeId : "c-vaxur-studio";
    const sec = CAMPUS_SECTION_BY_ID[safeOffice];
    const keyPrefix = (sec?.shortName || "VXR").slice(0, 3).toUpperCase();
    creatingTask = true;
    render();
    try {
      const created = await upsertWorkTask({
        officeId: safeOffice,
        source: "firestore",
        externalKey: `${keyPrefix}-${Math.floor(100 + Math.random() * 899)}`,
        title: clean,
        status: "todo",
      });
      if (created) {
        newTaskTitle = "";
        showToast?.(`Tarea creada en ${sec?.name || "VAXUR HUB"}`, 2400);
      } else {
        showToast?.("No se pudo crear la tarea (revisa permisos de Firestore).", 3200);
      }
    } finally {
      creatingTask = false;
      if (openState) render();
    }
  }

  async function handleSendSpaceChat(text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 240);
    if (!clean || sendingChat) return;
    const roomId = activeSpaceId === "global" ? "global" : OFFICE_IDS.includes(activeSpaceId) ? activeSpaceId : "global";
    if (roomId !== "global" && !isAuthorizedFn?.()) {
      showToast?.("Solo Workers y Admins pueden escribir en las sedes internas.", 3000);
      return;
    }
    sendingChat = true;
    try {
      const res = await sendRoomChatMessage(getProfile?.(), roomId, clean);
      if (!res?.ok) {
        showToast?.(res?.error || "No se pudo enviar el mensaje.", 2600);
      }
    } finally {
      sendingChat = false;
    }
  }

  // ── Surgical DOM Patchers (Never Disrupt Active Input Focus or Live Video!) ─
  let softRefreshScheduled = false;
  function scheduleSoftRefresh() {
    if (!openState || softRefreshScheduled) return;
    softRefreshScheduled = true;
    requestAnimationFrame(() => {
      softRefreshScheduled = false;
      if (!openState) return;
      const active = document.activeElement;
      const isTypingInsideHub =
        active &&
        rootEl.contains(active) &&
        (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT");
      const hasActiveScreenVideo = Boolean(
        activeView === "spaces" &&
          activeSpaceTab === "voice" &&
          rootEl.querySelector("[data-hub-screen-video]"),
      );
      if (isTypingInsideHub || hasActiveScreenVideo) {
        patchOnlineIndicatorsOnly();
        patchVoiceUiSurgically();
        patchTimerBarOnly();
        patchChatLogOnly();
        return;
      }
      render();
    });
  }

  function renderChatLogInnerHtml() {
    const user = getUser?.();
    if (!spaceChatMessages.length) {
      const label = activeSpaceId === "global" ? "# general" : OFFICE_LABELS[activeSpaceId] || "esta sala";
      return `
        <div class="vxh-chat-empty">
          <strong>Inicio de ${escapeHtml(label)}</strong>
          <p>Zona escrita sincronizada en tiempo real con el equipo y el mundo 3D. Escribe el primer mensaje.</p>
        </div>
      `;
    }
    return spaceChatMessages
      .map((m, idx) => {
        const isMe = Boolean(user?.uid && m.fromUid === user.uid);
        const prev = idx > 0 ? spaceChatMessages[idx - 1] : null;
        const grouped =
          prev &&
          prev.fromUid === m.fromUid &&
          Math.abs((m.createdAtMs || 0) - (prev.createdAtMs || 0)) < 180_000;
        const initial = (m.fromHandle || "V").slice(0, 1).toUpperCase();
        return `
          <div class="vxh-msg ${isMe ? "is-me" : ""} ${grouped ? "is-grouped" : ""}">
            ${
              grouped
                ? `<div class="vxh-msg-gutter">${escapeHtml(formatTimeHHMM(m.createdAtMs))}</div>`
                : `<div class="vxh-msg-avatar">${escapeHtml(initial)}</div>`
            }
            <div class="vxh-msg-body">
              ${
                grouped
                  ? ""
                  : `<div class="vxh-msg-head">
                      <span class="vxh-msg-author">${escapeHtml(m.fromHandle || "Miembro HUB")}</span>
                      <span class="vxh-msg-time">${escapeHtml(formatTimeHHMM(m.createdAtMs))}</span>
                    </div>`
              }
              <div class="vxh-msg-text">${escapeHtml(m.text)}</div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function patchChatLogOnly() {
    const logs = rootEl.querySelectorAll("[data-hub-chat-log]");
    if (!logs.length) return;
    const html = renderChatLogInnerHtml();
    for (const logEl of logs) {
      const wasNearBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 90;
      logEl.innerHTML = html;
      if (wasNearBottom) {
        logEl.scrollTop = logEl.scrollHeight;
      }
    }
  }

  // ── Voice Channel Live Presence, Screen Share Stage & Discord-Style Controls ─
  function getVoiceParticipantsForOffice(officeId) {
    if (!OFFICE_IDS.includes(officeId)) return [];
    const dir = getDirectoryProfiles?.() || [];
    const profile = getProfile?.();
    const dirByUid = new Map();
    const dirByName = new Map();
    for (const m of dir) {
      if (m?.uid) dirByUid.set(m.uid, m);
      const n = String(m?.handle || m?.displayName || "").trim().toLowerCase();
      if (n) dirByName.set(n, m);
    }

    const byKey = new Map();
    const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === officeId);

    // 1) Active WebRTC voice snapshot (highest real-time fidelity when connected to this room)
    if (isConnectedHere && Array.isArray(voiceSnapshot?.participants)) {
      for (const p of voiceSnapshot.participants) {
        const key = p.isSelf ? myUid || p.id || "self" : p.id || p.name;
        const dirMatch = p.isSelf
          ? profile
          : dirByUid.get(p.id) || dirByName.get(String(p.name || "").trim().toLowerCase()) || null;
        byKey.set(key, {
          id: p.id || key,
          uid: p.isSelf ? myUid || p.id : dirMatch?.uid || p.id,
          name: p.name || dirMatch?.handle || dirMatch?.displayName || (p.isSelf ? "Tú" : "Miembro VAXUR"),
          division: dirMatch?.division || "VAXUR",
          photoURL: dirMatch?.photoURL || "",
          isSelf: Boolean(p.isSelf),
          muted: Boolean(p.muted),
          deafened: Boolean(p.deafened),
          speaking: Boolean(p.speaking) && !p.muted,
          screenSharing: Boolean(p.screenSharing),
          inWebRtc: true,
        });
      }
    }

    // 2) Live multiplayer presence peers in this room (Firestore livePresence / WS peers)
    const livePeers = getVoiceRoomPeers?.(officeId) || [];
    for (const lp of livePeers) {
      const uid = lp.uid || lp.id;
      if (!uid || (myUid && uid === myUid)) continue;
      if (byKey.has(uid)) {
        const cur = byKey.get(uid);
        cur.muted = cur.muted || Boolean(lp.muted);
        cur.deafened = cur.deafened || Boolean(lp.deafened);
        cur.speaking = cur.speaking || (Boolean(lp.speaking) && !lp.muted);
        continue;
      }
      const dirMatch = dirByUid.get(uid) || dirByName.get(String(lp.name || "").trim().toLowerCase()) || null;
      byKey.set(uid, {
        id: lp.id || uid,
        uid,
        name: lp.name || dirMatch?.handle || "Miembro VAXUR",
        division: lp.division || dirMatch?.division || "VAXUR",
        photoURL: dirMatch?.photoURL || "",
        isSelf: false,
        muted: Boolean(lp.muted),
        deafened: Boolean(lp.deafened),
        speaking: Boolean(lp.speaking) && !lp.muted,
        screenSharing: String(dirMatch?.currentDeskId || "").endsWith(":screen"),
        inWebRtc: false,
      });
    }

    // 3) Online directory members currently in this office or Hub voice channel
    const voicePrefix = `voice:${officeId}`;
    for (const m of dir) {
      if (!m?.online || !m?.uid) continue;
      const deskId = String(m.currentDeskId || "");
      const inVoiceOrOffice = m.currentRoomId === officeId || deskId.startsWith(voicePrefix);
      if (!inVoiceOrOffice) continue;
      const isSelfRow = Boolean(myUid && m.uid === myUid);
      if (isSelfRow && !isConnectedHere) continue;
      if (byKey.has(m.uid)) {
        const cur = byKey.get(m.uid);
        if (!cur.photoURL && m.photoURL) cur.photoURL = m.photoURL;
        if (deskId.endsWith(":screen")) cur.screenSharing = true;
        continue;
      }
      byKey.set(m.uid, {
        id: m.uid,
        uid: m.uid,
        name: m.handle || m.displayName || "Miembro VAXUR",
        division: m.division || "VAXUR",
        photoURL: m.photoURL || "",
        isSelf: isSelfRow,
        muted: false,
        deafened: false,
        speaking: false,
        screenSharing: deskId.endsWith(":screen"),
        inWebRtc: false,
      });
    }

    const list = [...byKey.values()];
    list.sort((a, b) => {
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      if (a.screenSharing !== b.screenSharing) return a.screenSharing ? -1 : 1;
      if (a.speaking !== b.speaking) return a.speaking ? -1 : 1;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    return list;
  }

  function getActiveScreenSharesForOffice(officeId) {
    if (!voiceSnapshot?.connected || voiceSnapshot?.roomId !== officeId) return [];
    return Array.isArray(voiceSnapshot.screenShares) ? voiceSnapshot.screenShares : [];
  }

  function resolveFocusedScreenShare(shares) {
    if (!Array.isArray(shares) || !shares.length) {
      return { activeShare: null, shares: [] };
    }
    const found = selectedScreenPeerId
      ? shares.find((s) => s.peerId === selectedScreenPeerId)
      : null;
    if (found) return { activeShare: found, shares };
    const remoteFirst = shares.find((s) => !s.isSelf) || shares[0];
    return { activeShare: remoteFirst, shares };
  }

  function computeScreenStageSig(shares, activeShare) {
    const list = Array.isArray(shares) ? shares : [];
    return (
      list.map((s) => `${s.peerId}:${s.isSelf ? 1 : 0}`).join(",") +
      "|" +
      (activeShare?.peerId || "") +
      "|" +
      (voiceSnapshot?.isScreenSharing ? "1" : "0")
    );
  }

  function renderVoiceAvatarHtml(participant, sizeClass = "") {
    const photo = participant?.photoURL || "";
    const name = participant?.name || "V";
    if (photo) {
      return `<img class="vxh-voice-avatar-img ${sizeClass}" src="${escapeHtml(photo)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" />`;
    }
    return `<span class="vxh-voice-avatar-fallback ${sizeClass}">${escapeHtml(name.slice(0, 1).toUpperCase())}</span>`;
  }

  function renderVoiceBarInnerHtml(officeId) {
    if (!OFFICE_IDS.includes(officeId) || !isAuthorizedFn?.()) return "";
    const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === officeId);
    const participants = getVoiceParticipantsForOffice(officeId);
    const officeName = OFFICE_LABELS[officeId] || "Oficina";
    if (!isConnectedHere) {
      return `
        <button type="button" class="vxh-btn vxh-btn-voice" data-hub-action="voice-join" data-office-id="${escapeHtml(officeId)}" title="Entrar al canal de voz en vivo de ${escapeHtml(officeName)}">
          ${ICONS.volume}
          <span>${participants.length > 0 ? `Unirse a voz (${participants.length})` : "Unirse a voz"}</span>
        </button>
      `;
    }
    const sharingNow = Boolean(voiceSnapshot?.isScreenSharing);
    return `
      <div class="vxh-voice-live-group">
        <button type="button" class="vxh-voice-pill" data-hub-space-tab="voice" title="Abrir sala de voz y pantalla">
          <span class="vxh-live-dot"></span>
          <span>Voz · ${participants.length || 1}</span>
        </button>
        <button type="button" class="vxh-icon-btn ${voiceSnapshot?.muted ? "is-danger" : ""}" data-hub-action="voice-mute" title="${voiceSnapshot?.muted ? "Activar micrófono" : "Silenciar micrófono"}">
          ${voiceSnapshot?.muted ? ICONS.micOff : ICONS.mic}
        </button>
        <button type="button" class="vxh-icon-btn ${voiceSnapshot?.deafened ? "is-danger" : ""}" data-hub-action="voice-deafen" title="${voiceSnapshot?.deafened ? "Activar audio" : "Silenciar audio"}">
          ${voiceSnapshot?.deafened ? ICONS.headphonesOff : ICONS.headphones}
        </button>
        <button type="button" class="vxh-icon-btn ${sharingNow ? "is-pink-live" : ""}" data-hub-action="voice-screen" title="${sharingNow ? "Dejar de compartir pantalla" : "Compartir pantalla"}">
          ${sharingNow ? ICONS.screenOff : ICONS.screen}
        </button>
        <button type="button" class="vxh-btn vxh-btn-danger-ghost" data-hub-action="voice-leave" title="Desconectar del canal de voz">Salir</button>
      </div>
    `;
  }

  function renderRailVoiceUsersHtml(officeId) {
    const participants = getVoiceParticipantsForOffice(officeId);
    if (!participants.length) return "";
    return participants
      .map(
        (p) => `
          <div class="vxh-rail-voice-user ${p.speaking ? "is-speaking" : ""}">
            <span class="vxh-rail-voice-avatar ${p.speaking ? "is-speaking" : ""}">
              ${renderVoiceAvatarHtml(p, "is-xs")}
            </span>
            <span class="vxh-rail-voice-name">${escapeHtml(p.name)}${p.isSelf ? " (Tú)" : ""}</span>
            <span class="vxh-rail-voice-flags">
              ${p.screenSharing ? `<span class="vxh-live-screen-badge" title="Compartiendo pantalla">LIVE</span>` : ""}
              ${p.muted ? `<span class="vxh-rail-flag is-muted" title="Silenciado">${ICONS.micOff}</span>` : ""}
              ${p.deafened ? `<span class="vxh-rail-flag is-muted" title="Ensordecido">${ICONS.headphonesOff}</span>` : ""}
            </span>
          </div>
        `,
      )
      .join("");
  }

  function renderRailVoiceStatusCardHtml() {
    if (!voiceSnapshot?.connected || !voiceSnapshot?.roomId) return "";
    const roomId = voiceSnapshot.roomId;
    const sec = CAMPUS_SECTION_BY_ID[roomId];
    const label = sec?.shortName || OFFICE_LABELS[roomId] || "Sala de voz";
    const participants = getVoiceParticipantsForOffice(roomId);
    const sharingNow = Boolean(voiceSnapshot.isScreenSharing);
    return `
      <div class="vxh-rail-connected-card">
        <button type="button" class="vxh-rail-connected-info" data-hub-action="voice-goto-active" title="Ir a la sala de voz activa">
          <span class="vxh-rail-connected-head">
            <span class="vxh-live-dot"></span>
            <strong>Voz conectada</strong>
          </span>
          <span class="vxh-rail-connected-sub">${escapeHtml(label)} · ${participants.length || 1} ${(participants.length || 1) === 1 ? "persona" : "personas"}${sharingNow ? " · Pantalla" : ""}</span>
        </button>
        <div class="vxh-rail-connected-btns">
          <button type="button" class="vxh-icon-btn ${voiceSnapshot.muted ? "is-danger" : ""}" data-hub-action="voice-mute" title="${voiceSnapshot.muted ? "Activar micrófono" : "Silenciar"}">${voiceSnapshot.muted ? ICONS.micOff : ICONS.mic}</button>
          <button type="button" class="vxh-icon-btn ${sharingNow ? "is-pink-live" : ""}" data-hub-action="voice-screen" title="${sharingNow ? "Dejar de compartir pantalla" : "Compartir pantalla"}">${sharingNow ? ICONS.screenOff : ICONS.screen}</button>
          <button type="button" class="vxh-icon-btn is-danger" data-hub-action="voice-leave" title="Desconectar">${ICONS.phoneOff}</button>
        </div>
      </div>
    `;
  }

  function renderVoiceChatBannerHtml(officeId) {
    if (!OFFICE_IDS.includes(officeId) || !isAuthorizedFn?.()) return "";
    const participants = getVoiceParticipantsForOffice(officeId);
    const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === officeId);
    const someoneSharing = participants.some((p) => p.screenSharing);
    if (!participants.length && !isConnectedHere) {
      return `
        <div class="vxh-chat-voice-strip is-idle">
          <div class="vxh-chat-voice-left">
            <span class="vxh-chat-voice-ico">${ICONS.volume}</span>
            <span class="vxh-chat-voice-copy"><strong>Zona escrita</strong> · ¿Prefieres hablar o compartir pantalla? Entra en la sala de voz.</span>
          </div>
          <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-space-tab="voice">Abrir sala de voz →</button>
        </div>
      `;
    }
    const previewNames = participants
      .slice(0, 3)
      .map((p) => p.name)
      .join(", ");
    const extraCount = participants.length > 3 ? ` +${participants.length - 3}` : "";
    return `
      <div class="vxh-chat-voice-strip is-active">
        <div class="vxh-chat-voice-left">
          <span class="vxh-live-dot"></span>
          <span class="vxh-chat-voice-copy">
            <strong>${participants.length} en la Sala de voz</strong> (${escapeHtml(previewNames)}${extraCount})
            ${someoneSharing ? `<span class="vxh-live-screen-badge">PANTALLA EN DIRECTO</span>` : ""}
          </span>
        </div>
        <div class="vxh-chat-voice-actions">
          ${
            isConnectedHere
              ? `<button type="button" class="vxh-btn vxh-btn-solid-sm" data-hub-space-tab="voice">Ver sala de voz →</button>`
              : `<button type="button" class="vxh-btn vxh-btn-voice" data-hub-action="voice-join" data-office-id="${escapeHtml(officeId)}">${ICONS.volume}<span>Entrar a voz</span></button>`
          }
        </div>
      </div>
    `;
  }

  function renderVoiceScreenStageHtml(officeId) {
    const shares = getActiveScreenSharesForOffice(officeId);
    const { activeShare } = resolveFocusedScreenShare(shares);
    if (!activeShare) {
      const canShare = voiceSnapshot?.canScreenShare !== false;
      return `
        <div class="vxh-screen-idle-bar">
          <div class="vxh-screen-idle-copy">
            <span class="vxh-screen-idle-ico">${ICONS.screen}</span>
            <div>
              <strong>Compartir pantalla en tiempo real</strong>
              <span>${
                canShare
                  ? "Comparte tu ventana o escritorio para que todos los conectados en esta sala la vean al instante."
                  : "En este dispositivo móvil puedes ver las pantallas que compartan tus compañeros en tiempo real."
              }</span>
            </div>
          </div>
          ${
            canShare
              ? `<button type="button" class="vxh-btn vxh-btn-solid-sm" data-hub-action="voice-screen" data-halo-accent="pink">
                  ${ICONS.screen}
                  <span>Compartir mi pantalla</span>
                </button>`
              : ""
          }
        </div>
      `;
    }

    return `
      <div class="vxh-screen-stage-card" data-hub-screen-stage-card>
        <div class="vxh-screen-stage-head">
          <div class="vxh-screen-presenter">
            <span class="vxh-live-screen-badge">EN DIRECTO · PANTALLA</span>
            <strong>${escapeHtml(activeShare.isSelf ? "Estás compartiendo tu pantalla" : `Pantalla de ${activeShare.name}`)}</strong>
          </div>
          <div class="vxh-screen-stage-tools">
            ${
              shares.length > 1
                ? `<div class="vxh-screen-switchers">
                    ${shares
                      .map(
                        (s) => `
                          <button type="button" class="vxh-screen-pill ${s.peerId === activeShare.peerId ? "is-active" : ""}" data-hub-focus-screen="${escapeHtml(s.peerId)}">
                            ${escapeHtml(s.isSelf ? "Tu pantalla" : s.name)}
                          </button>
                        `,
                      )
                      .join("")}
                  </div>`
                : ""
            }
            <button type="button" class="vxh-icon-btn vxh-screen-tool-btn" data-hub-action="voice-fullscreen-screen" title="Pantalla completa" aria-label="Pantalla completa">
              ${ICONS.fullscreen}
            </button>
            ${
              activeShare.isSelf || voiceSnapshot?.isScreenSharing
                ? `<button type="button" class="vxh-btn vxh-btn-danger-ghost vxh-screen-stop-btn" data-hub-action="voice-stop-screen">Dejar de compartir</button>`
                : ""
            }
          </div>
        </div>
        <div class="vxh-screen-video-frame">
          <video class="vxh-screen-video" data-hub-screen-video data-peer-id="${escapeHtml(activeShare.peerId)}" autoplay playsinline muted></video>
        </div>
      </div>
    `;
  }

  function renderVoiceStageParticipantsHtml(officeId) {
    const participants = getVoiceParticipantsForOffice(officeId);
    const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === officeId);
    if (!participants.length) {
      return `
        <div class="vxh-voice-empty-roster">
          <strong>Sala de voz libre</strong>
          <p>Todavía no hay nadie conectado en este canal. Pulsa <strong>Entrar al canal de voz</strong> para iniciar conversación y compartir pantalla.</p>
        </div>
      `;
    }
    return participants
      .map((p) => {
        const statusText = p.deafened
          ? "Audio desactivado"
          : p.muted
            ? "Silenciado"
            : p.speaking
              ? "Hablando…"
              : "Conectado";
        return `
          <article class="vxh-voice-tile ${p.speaking ? "is-speaking" : ""} ${p.screenSharing ? "is-presenting" : ""} ${p.muted ? "is-muted" : ""}">
            <div class="vxh-voice-tile-top">
              <div class="vxh-voice-avatar-ring ${p.speaking ? "is-speaking" : ""}">
                ${renderVoiceAvatarHtml(p, "is-lg")}
                ${
                  p.speaking
                    ? `<span class="vxh-eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>`
                    : ""
                }
              </div>
              <div class="vxh-voice-tile-badges">
                ${
                  p.screenSharing
                    ? `<button type="button" class="vxh-live-screen-badge is-clickable" ${isConnectedHere ? `data-hub-focus-screen="${escapeHtml(p.id)}"` : ""} title="Ver pantalla compartida">PANTALLA</button>`
                    : ""
                }
                ${p.muted ? `<span class="vxh-tile-state-ico is-danger" title="Micrófono silenciado">${ICONS.micOff}</span>` : ""}
                ${p.deafened ? `<span class="vxh-tile-state-ico is-danger" title="Audio silenciado">${ICONS.headphonesOff}</span>` : ""}
              </div>
            </div>
            <div class="vxh-voice-tile-body">
              <div class="vxh-voice-tile-name">
                <span>${escapeHtml(p.name)}</span>
                ${p.isSelf ? `<span class="vxh-tag">Tú</span>` : ""}
              </div>
              <div class="vxh-voice-tile-meta">
                <span class="vxh-voice-state-dot ${p.speaking ? "is-speaking" : p.muted ? "is-muted" : "is-live"}"></span>
                <span>${escapeHtml(statusText)}</span>
                <span>·</span>
                <span>${escapeHtml(p.division || "VAXUR")}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderVoiceDockHtml(officeId) {
    const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === officeId);
    if (!isConnectedHere) return "";
    const mutedNow = Boolean(voiceSnapshot?.muted);
    const deafenedNow = Boolean(voiceSnapshot?.deafened);
    const sharingNow = Boolean(voiceSnapshot?.isScreenSharing);
    const canShare = voiceSnapshot?.canScreenShare !== false;
    return `
      <div class="vxh-voice-dock-inner">
        <button type="button" class="vxh-dock-btn ${mutedNow ? "is-danger" : ""}" data-hub-action="voice-mute">
          ${mutedNow ? ICONS.micOff : ICONS.mic}
          <span>${mutedNow ? "Activar mic" : "Silenciar"}</span>
        </button>
        <button type="button" class="vxh-dock-btn ${deafenedNow ? "is-danger" : ""}" data-hub-action="voice-deafen">
          ${deafenedNow ? ICONS.headphonesOff : ICONS.headphones}
          <span>${deafenedNow ? "Activar audio" : "Ensordecer"}</span>
        </button>
        <button type="button" class="vxh-dock-btn ${sharingNow ? "is-pink-live" : ""}" data-hub-action="voice-screen" data-halo-accent="pink" ${!canShare && !sharingNow ? "disabled" : ""} title="${canShare ? "Compartir pantalla con la sala" : "No soportado en este navegador"}">
          ${sharingNow ? ICONS.screenOff : ICONS.screen}
          <span>${sharingNow ? "Dejar pantalla" : "Compartir pantalla"}</span>
        </button>
        <button type="button" class="vxh-dock-btn ${voiceSideChatOpen ? "is-active" : ""}" data-hub-action="voice-toggle-chat">
          ${ICONS.chatPanel}
          <span>${voiceSideChatOpen ? "Ocultar chat" : "Chat escrito"}</span>
        </button>
        <button type="button" class="vxh-dock-btn is-leave" data-hub-action="voice-leave">
          ${ICONS.phoneOff}
          <span>Desconectar</span>
        </button>
      </div>
    `;
  }

  function renderSpaceVoiceTabHtml(officeId) {
    if (!isAuthorizedFn?.()) {
      return renderVisitorRestrictedHtml("los canales de voz y compartición de pantalla de esta sede");
    }
    const sec = CAMPUS_SECTION_BY_ID[officeId];
    const officeName = sec?.name || OFFICE_LABELS[officeId] || "Sala de voz";
    const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === officeId);
    const isConnectedElsewhere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId && voiceSnapshot.roomId !== officeId);
    const participants = getVoiceParticipantsForOffice(officeId);
    const shares = getActiveScreenSharesForOffice(officeId);
    const { activeShare } = resolveFocusedScreenShare(shares);
    lastScreenStageSig = computeScreenStageSig(shares, activeShare);

    const sideChatHtml = voiceSideChatOpen
      ? `
        <aside class="vxh-voice-sidechat" aria-label="Chat escrito de la sala">
          <div class="vxh-voice-sidechat-head">
            <div>
              <strong># chat-escrito</strong>
              <span>${escapeHtml(sec?.shortName || officeName)} · Tiempo real</span>
            </div>
            <button type="button" class="vxh-icon-btn" data-hub-action="voice-toggle-chat" title="Cerrar chat lateral" aria-label="Cerrar chat lateral">×</button>
          </div>
          <div class="vxh-chat-log vxh-voice-chat-log" data-hub-chat-log>${renderChatLogInnerHtml()}</div>
          <form class="vxh-chat-composer vxh-voice-chat-composer" data-hub-chat-form autocomplete="off">
            <input
              type="text"
              name="message"
              maxlength="240"
              class="vxh-chat-input"
              placeholder="Escribir en ${escapeHtml(sec?.shortName || "la sala")}…"
              aria-label="Escribir mensaje en chat escrito"
            />
            <button type="submit" class="vxh-btn vxh-btn-solid-sm vxh-send-btn" aria-label="Enviar">
              ${ICONS.send}
            </button>
          </form>
        </aside>
      `
      : "";

    if (!isConnectedHere) {
      const otherLabel = isConnectedElsewhere ? OFFICE_LABELS[voiceSnapshot.roomId] || "otra sala" : "";
      return `
        <div class="vxh-voice-workspace ${voiceSideChatOpen ? "has-sidechat" : ""}">
          <div class="vxh-voice-stage-col">
            <div class="vxh-voice-stage-scroll">
              <div class="vxh-voice-lobby-card">
                <div class="vxh-voice-lobby-head">
                  <div>
                    <span class="vxh-kicker">CANAL DE VOZ EN DIRECTO · ${escapeHtml(sec?.shortName || officeName)}</span>
                    <h3>Sala de voz y pantalla compartida</h3>
                    <p>Al entrar se activará tu micrófono (puedes silenciarlo en cualquier momento) y podrás escuchar al equipo y compartir o ver pantallas en directo.</p>
                  </div>
                  <span class="vxh-voice-count-pill ${participants.length > 0 ? "is-live" : ""}" data-hub-voice-stage-meta>
                    <span class="${participants.length > 0 ? "vxh-live-dot" : "vxh-idle-dot"}"></span>
                    <span>${participants.length} ${participants.length === 1 ? "conectado" : "conectados"}</span>
                  </span>
                </div>

                ${
                  isConnectedElsewhere
                    ? `<div class="vxh-voice-alert">Estás conectado ahora mismo en <strong>${escapeHtml(otherLabel)}</strong>. Si entras aquí cambiarás automáticamente de sala de voz.</div>`
                    : ""
                }

                <div class="vxh-voice-section-head">
                  <h4>USUARIOS CONECTADOS EN ESTA SALA (${participants.length})</h4>
                  <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="voice-toggle-chat">
                    ${ICONS.chatPanel}
                    <span>${voiceSideChatOpen ? "Ocultar chat" : "Ver chat escrito"}</span>
                  </button>
                </div>

                <div class="vxh-voice-roster-grid" data-hub-voice-roster data-office-id="${escapeHtml(officeId)}">
                  ${renderVoiceStageParticipantsHtml(officeId)}
                </div>

                <div class="vxh-voice-lobby-cta">
                  <button type="button" class="vxh-btn vxh-btn-voice-lg" data-hub-action="voice-join" data-office-id="${escapeHtml(officeId)}" data-halo-accent="pink">
                    ${ICONS.volume}
                    <span>${isConnectedElsewhere ? "Cambiar a esta sala de voz" : "Entrar al canal de voz"}</span>
                  </button>
                  <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-space-tab="chat">
                    Solo escribir en el chat
                  </button>
                </div>
              </div>
            </div>
          </div>
          ${sideChatHtml}
        </div>
      `;
    }

    return `
      <div class="vxh-voice-workspace is-live ${voiceSideChatOpen ? "has-sidechat" : ""}">
        <div class="vxh-voice-stage-col">
          <div class="vxh-voice-stage-scroll">
            <div class="vxh-voice-live-header">
              <div class="vxh-voice-live-title">
                <span class="vxh-live-dot"></span>
                <strong>Conectado · Sala de voz ${escapeHtml(sec?.shortName || officeName)}</strong>
                <span class="vxh-voice-meta-chip" data-hub-voice-stage-meta>${participants.length} ${participants.length === 1 ? "conectado" : "conectados"}</span>
                <span class="vxh-voice-meta-chip">WebRTC HD</span>
              </div>
              ${
                voiceSnapshot?.micError
                  ? `<div class="vxh-voice-alert is-warn">
                      <span>${escapeHtml(voiceSnapshot.micError)}</span>
                      <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="voice-mute">Reintentar mic</button>
                    </div>`
                  : ""
              }
              ${
                voiceSnapshot?.screenError
                  ? `<div class="vxh-voice-alert is-warn"><span>${escapeHtml(voiceSnapshot.screenError)}</span></div>`
                  : ""
              }
            </div>

            <div class="vxh-screen-stage-wrap" data-hub-screen-stage-wrap data-office-id="${escapeHtml(officeId)}">
              ${renderVoiceScreenStageHtml(officeId)}
            </div>

            <div class="vxh-voice-section-head">
              <h4>CONECTADOS EN LA SALA (${participants.length})</h4>
              <span>Audio en directo · Sin atenuación 3D</span>
            </div>

            <div class="vxh-voice-roster-grid" data-hub-voice-roster data-office-id="${escapeHtml(officeId)}">
              ${renderVoiceStageParticipantsHtml(officeId)}
            </div>
          </div>

          <div class="vxh-voice-dock" data-hub-voice-dock data-office-id="${escapeHtml(officeId)}">
            ${renderVoiceDockHtml(officeId)}
          </div>
        </div>
        ${sideChatHtml}
      </div>
    `;
  }

  function syncVoiceVideoStreams() {
    if (!openState || activeView !== "spaces" || activeSpaceTab !== "voice") return;
    const videoEl = rootEl.querySelector("[data-hub-screen-video]");
    if (!videoEl) return;
    const shares = getActiveScreenSharesForOffice(activeSpaceId);
    const { activeShare } = resolveFocusedScreenShare(shares);
    const stream = activeShare?.stream || null;
    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    if (stream) {
      videoEl.play?.().catch(() => {});
    }
  }

  function patchVoiceControlsOnly() {
    const slot = rootEl.querySelector("[data-hub-voice-bar]");
    if (slot) {
      const officeId = slot.dataset.officeId || "";
      slot.innerHTML = renderVoiceBarInnerHtml(officeId);
    }
  }

  function patchVoiceUiSurgically() {
    patchVoiceControlsOnly();

    // Patch sidebar voice channel rosters & counts
    for (const officeBlock of rootEl.querySelectorAll("[data-hub-rail-voice-office]")) {
      const offId = officeBlock.dataset.hubRailVoiceOffice || "";
      const participants = getVoiceParticipantsForOffice(offId);
      const someoneSharing = participants.some((p) => p.screenSharing);
      const countEl = officeBlock.querySelector("[data-hub-rail-voice-count]");
      if (countEl) {
        countEl.textContent = participants.length ? String(participants.length) : "";
        countEl.classList.toggle("is-empty", !participants.length);
      }
      const liveTagEl = officeBlock.querySelector("[data-hub-rail-voice-screen]");
      if (liveTagEl) {
        liveTagEl.hidden = !someoneSharing;
      }
      const usersEl = officeBlock.querySelector("[data-hub-rail-voice-users]");
      if (usersEl) {
        usersEl.innerHTML = renderRailVoiceUsersHtml(offId);
      }
    }

    // Patch sidebar bottom connected voice card
    const railStatusEl = rootEl.querySelector("[data-hub-rail-voice-status]");
    if (railStatusEl) {
      railStatusEl.innerHTML = renderRailVoiceStatusCardHtml();
    }

    // Patch subtab badge count
    const tabCountEl = rootEl.querySelector("[data-hub-voice-tab-count]");
    if (tabCountEl && OFFICE_IDS.includes(activeSpaceId)) {
      const count = getVoiceParticipantsForOffice(activeSpaceId).length;
      tabCountEl.textContent = count > 0 ? String(count) : "";
      tabCountEl.hidden = count === 0;
    }

    // Patch chat-tab voice strip
    const bannerEl = rootEl.querySelector("[data-hub-voice-banner]");
    if (bannerEl) {
      const offId = bannerEl.dataset.officeId || "";
      bannerEl.innerHTML = renderVoiceChatBannerHtml(offId);
    }

    // Patch Voice Stage roster, dock, meta count, and screen stage (ONLY replace video container if streams changed!)
    const rosterEl = rootEl.querySelector("[data-hub-voice-roster]");
    if (rosterEl) {
      const offId = rosterEl.dataset.officeId || "";
      const participants = getVoiceParticipantsForOffice(offId);
      rosterEl.innerHTML = renderVoiceStageParticipantsHtml(offId);
      const metaEl = rootEl.querySelector("[data-hub-voice-stage-meta]");
      if (metaEl) {
        metaEl.textContent = `${participants.length} ${participants.length === 1 ? "conectado" : "conectados"}`;
      }
    }

    const dockEl = rootEl.querySelector("[data-hub-voice-dock]");
    if (dockEl) {
      const offId = dockEl.dataset.officeId || "";
      dockEl.innerHTML = renderVoiceDockHtml(officeIdSafe(offId));
    }

    const stageWrap = rootEl.querySelector("[data-hub-screen-stage-wrap]");
    if (stageWrap) {
      const offId = stageWrap.dataset.officeId || "";
      const shares = getActiveScreenSharesForOffice(offId);
      const { activeShare } = resolveFocusedScreenShare(shares);
      const nextSig = computeScreenStageSig(shares, activeShare);
      if (nextSig !== lastScreenStageSig) {
        lastScreenStageSig = nextSig;
        stageWrap.innerHTML = renderVoiceScreenStageHtml(offId);
      }
      syncVoiceVideoStreams();
    }
  }

  function officeIdSafe(offId) {
    return offId || activeSpaceId;
  }

  function renderTimerBarHtml() {
    if (!activeTimerTask) return "";
    const sec = Math.max(0, Math.floor((Date.now() - timerStartedAtMs) / 1000));
    return `
      <div class="vxh-timer-banner" data-hub-timer-bar>
        <div class="vxh-timer-left">
          <span class="vxh-live-dot"></span>
          <span class="vxh-timer-clock" data-hub-timer-clock>${formatDuration(sec)}</span>
          <span class="vxh-timer-meta">
            <strong>${escapeHtml(activeTimerTask.externalKey)}</strong> · ${escapeHtml(activeTimerTask.title)}
          </span>
        </div>
        <button type="button" class="vxh-btn vxh-btn-solid-sm" data-hub-action="stop-timer">Detener y guardar</button>
      </div>
    `;
  }

  function patchTimerBarOnly() {
    const clockEl = rootEl.querySelector("[data-hub-timer-clock]");
    if (!clockEl || !activeTimerTask) return;
    const sec = Math.max(0, Math.floor((Date.now() - timerStartedAtMs) / 1000));
    clockEl.textContent = formatDuration(sec);
  }

  function patchOnlineIndicatorsOnly() {
    const count = Math.max(1, Number(getOnlineCount?.()) || 1);
    for (const el of rootEl.querySelectorAll("[data-hub-online-count]")) {
      el.textContent = String(count);
    }
  }

  // ── Shared Topbar & Mini Quick-Access Buttons ──────────────────────────────
  function renderProfileAvatarHtml(profile, sizeClass = "") {
    const photo = profile?.photoURL || "";
    const name = profile?.appearance?.name || profile?.displayName || "V";
    if (photo) {
      return `<img class="vxh-avatar-img ${sizeClass}" src="${escapeHtml(photo)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" />`;
    }
    return `<span class="vxh-avatar-fallback ${sizeClass}">${escapeHtml(name.slice(0, 1).toUpperCase())}</span>`;
  }

  function renderTopbarHtml() {
    const profile = getProfile?.();
    const isAdmin = Boolean(isAdminFn?.());

    return `
      <header class="vxh-topbar">
        <div class="vxh-topbar-left">
          <button type="button" class="vxh-brand-btn" data-hub-nav="home" title="VAXUR HUB · Inicio" aria-label="VAXUR HUB">
            <span class="vxh-brand-wordmark" aria-hidden="true">
              <span class="vxh-brand-va">VA</span><img class="vxh-brand-logo" src="/assets/aistudio/equissinfondo_c2819c8c.png" alt="" /><span class="vxh-brand-ur">UR</span>
            </span>
            <span class="vxh-brand-text">HUB</span>
          </button>
        </div>

        ${
          activeView !== "home"
            ? `<nav class="vxh-top-nav" aria-label="Navegación principal">
                <button type="button" class="vxh-nav-tab ${activeView === "home" ? "is-active" : ""}" data-hub-nav="home">Inicio</button>
                <button type="button" class="vxh-nav-tab ${activeView === "spaces" ? "is-active" : ""}" data-hub-nav="spaces">Salas de trabajo</button>
                <button type="button" class="vxh-nav-tab ${activeView === "tasks" ? "is-active" : ""}" data-hub-nav="tasks">Mis tareas</button>
              </nav>`
            : ""
        }

        <div class="vxh-topbar-right">
          <div class="vxh-mini-dock" role="group" aria-label="Accesos directos">
            <button type="button" class="vxh-mini-btn ${activeView === "github" ? "is-active" : ""}" data-hub-nav="github" title="GitHub · Repositorios, Issues y Commits" aria-label="GitHub">
              ${ICONS.github}
            </button>
            <button type="button" class="vxh-mini-btn ${activeView === "linear" ? "is-active" : ""}" data-hub-nav="linear" title="Linear · Issues, Ciclos y Proyectos" aria-label="Linear">
              ${ICONS.linear}
            </button>
            ${
              isAdmin
                ? `<button type="button" class="vxh-mini-btn" data-hub-action="open-admin" title="Panel de Administración" aria-label="Admin">
                    ${ICONS.admin}
                  </button>`
                : ""
            }
            <button type="button" class="vxh-mini-btn vxh-mini-profile" data-hub-action="open-profile" title="Tu perfil y avatar" aria-label="Tu perfil">
              ${renderProfileAvatarHtml(profile)}
              <span class="vxh-mini-online-dot" aria-hidden="true"></span>
            </button>
          </div>
        </div>
      </header>
    `;
  }

  // ── VIEW 1: MENÚ INICIAL (VIDEO-GAME START SCREEN · VAXUR.ES DNA) ─────────
  function renderHomeViewHtml() {
    const profile = getProfile?.();
    const firstName = (profile?.appearance?.name || profile?.displayName || "Equipo").split(/\s+/)[0];
    const onlineCount = Math.max(1, Number(getOnlineCount?.()) || 1);
    const allTasks = buildUnifiedTasks();
    const pendingTasks = allTasks.filter((t) => t.isPending).length;

    return `
      <main class="vxh-home">
        <div class="vxh-home-center">
          <div class="vxh-home-intro vxh-stagger" style="--vxh-i:0">
            <h1 class="vxh-home-title">Hola, ${escapeHtml(firstName)}</h1>
            <p class="vxh-home-sub">
              <button type="button" class="vxh-sub-stat-btn" data-hub-action="open-team">
                <span class="vxh-live-dot"></span>
                <span><strong data-hub-online-count>${onlineCount}</strong> en línea</span>
              </button>
              <span class="vxh-dot-sep">·</span>
              <span><strong>${pendingTasks}</strong> ${pendingTasks === 1 ? "tarea pendiente" : "tareas pendientes"}</span>
            </p>
          </div>

          ${renderTimerBarHtml()}

          <div class="vxh-game-menu" role="menu" aria-label="Menú principal de VAXUR HUB">
            <button type="button" class="vxh-game-item is-world vxh-stagger vxh-halo-card" style="--vxh-i:1" role="menuitem" data-hub-action="enter-world" data-halo-accent="pink">
              <div class="vxh-game-item-head">
                <span class="vxh-card-icon">${ICONS.world}</span>
                <div class="vxh-game-meta-right">
                  <span class="vxh-game-index">01</span>
                  <span class="vxh-game-arrow">${ICONS.arrowRight}</span>
                </div>
              </div>
              <div class="vxh-game-item-main">
                <h2>Entrar al mundo</h2>
                <span class="vxh-game-action">Abrir campus 3D</span>
              </div>
            </button>

            <button type="button" class="vxh-game-item is-spaces vxh-stagger vxh-halo-card" style="--vxh-i:2" role="menuitem" data-hub-nav="spaces" data-halo-accent="emerald">
              <div class="vxh-game-item-head">
                <span class="vxh-card-icon">${ICONS.spaces}</span>
                <div class="vxh-game-meta-right">
                  <span class="vxh-card-tag">FORO · CHAT · VOZ</span>
                  <span class="vxh-game-index">02</span>
                </div>
              </div>
              <div class="vxh-game-item-main">
                <h2>Salas de trabajo</h2>
                <span class="vxh-game-action">Explorar espacios ${ICONS.arrowRight}</span>
              </div>
            </button>

            <button type="button" class="vxh-game-item is-tasks vxh-stagger vxh-halo-card" style="--vxh-i:3" role="menuitem" data-hub-nav="tasks" data-halo-accent="emerald">
              <div class="vxh-game-item-head">
                <span class="vxh-card-icon">${ICONS.tasks}</span>
                <div class="vxh-game-meta-right">
                  <span class="vxh-card-tag ${pendingTasks > 0 ? "has-pink-signal" : ""}">${pendingTasks} PENDIENTES</span>
                  <span class="vxh-game-index">03</span>
                </div>
              </div>
              <div class="vxh-game-item-main">
                <h2>Mis tareas</h2>
                <span class="vxh-game-action">Gestionar tareas ${ICONS.arrowRight}</span>
              </div>
            </button>
          </div>

          <footer class="vxh-home-foot vxh-stagger" style="--vxh-i:4">
            <span class="vxh-madrid-clock">
              <span class="vxh-pink-spark" aria-hidden="true"></span>
              <span>MADRID <strong data-hub-madrid-clock>${escapeHtml(formatMadridClock())}</strong></span>
            </span>
            <a class="vxh-ext-link" href="https://vaxur.es" target="_blank" rel="noopener noreferrer">vaxur.es ↗</a>
          </footer>
        </div>
      </main>
    `;
  }

  // ── VIEW 2: SALAS DE TRABAJO (DISCORD / FORUM WORKSPACE) ───────────────────
  function renderSpacesSidebarHtml() {
    const dir = getDirectoryProfiles?.() || [];
    const onlineMembers = dir.filter((p) => p.online);
    const isAuthorized = Boolean(isAuthorizedFn?.());

    return `
      <aside class="vxh-rail ${mobileDrawerOpen ? "is-open" : ""}" aria-label="Espacios y canales">
        <div class="vxh-rail-mobile-head">
          <span>ESPACIOS VAXUR HUB</span>
          <button type="button" class="vxh-icon-btn" data-hub-action="close-drawer" aria-label="Cerrar canales">×</button>
        </div>

        <div class="vxh-rail-group vxh-rail-mobile-nav">
          <div class="vxh-rail-label">MENÚ</div>
          <button type="button" class="vxh-channel-btn" data-hub-nav="home">
            <span class="vxh-ch-prefix">←</span>
            <span class="vxh-ch-name">Inicio</span>
          </button>
          <button type="button" class="vxh-channel-btn" data-hub-nav="tasks">
            <span class="vxh-ch-ico">${ICONS.tasks}</span>
            <span class="vxh-ch-name">Mis tareas</span>
          </button>
        </div>

        <div class="vxh-rail-group">
          <div class="vxh-rail-label">FORO GENERAL</div>
          <button type="button" class="vxh-channel-btn ${activeSpaceId === "global" ? "is-active" : ""}" data-hub-select-space="global">
            <span class="vxh-ch-prefix">#</span>
            <span class="vxh-ch-name">general</span>
            <span class="vxh-ch-meta">${onlineMembers.length || 1}</span>
          </button>
        </div>

        <div class="vxh-rail-group">
          <div class="vxh-rail-label">SEDES · TEXTO Y VOZ</div>
          ${CAMPUS_SECTIONS.map((sec) => {
            const meta = PILLAR_META[sec.id];
            const voiceParticipants = getVoiceParticipantsForOffice(sec.id);
            const isConnectedHere = Boolean(voiceSnapshot?.connected && voiceSnapshot?.roomId === sec.id);
            const someoneSharing = voiceParticipants.some((p) => p.screenSharing);
            const divSub = VAXUR_DIVISION_SUBS[sec.id] || "";
            const isChatActive = activeSpaceId === sec.id && activeSpaceTab !== "voice";
            const isVoiceActive = activeSpaceId === sec.id && activeSpaceTab === "voice";
            return `
              <div class="vxh-rail-office-group ${activeSpaceId === sec.id ? "is-current" : ""}" data-hub-rail-voice-office="${escapeHtml(sec.id)}">
                <div class="vxh-rail-office-head" title="${escapeHtml(divSub)}">
                  <span class="vxh-ch-num">${escapeHtml(meta?.num || "·")}</span>
                  <span class="vxh-rail-office-title">${escapeHtml(sec.shortName)}</span>
                  ${!isAuthorized ? `<span class="vxh-ch-lock" title="Solo Workers/Admins">🔒</span>` : ""}
                </div>
                <button type="button" class="vxh-channel-btn vxh-subchannel-btn ${isChatActive ? "is-active" : ""}" data-hub-select-space="${escapeHtml(sec.id)}" data-hub-target-tab="chat" title="Zona escrita de ${escapeHtml(sec.name)}">
                  <span class="vxh-ch-prefix">#</span>
                  <span class="vxh-ch-name">chat-escrito</span>
                </button>
                <button type="button" class="vxh-channel-btn vxh-subchannel-btn vxh-subchannel-voice ${isVoiceActive ? "is-active" : ""} ${isConnectedHere ? "is-connected" : ""}" data-hub-select-space="${escapeHtml(sec.id)}" data-hub-target-tab="voice" title="Sala de voz y pantalla compartida de ${escapeHtml(sec.name)}">
                  <span class="vxh-ch-ico">${ICONS.volume}</span>
                  <span class="vxh-ch-name">Sala de voz</span>
                  <span class="vxh-live-screen-badge vxh-rail-live-tag" data-hub-rail-voice-screen ${someoneSharing ? "" : "hidden"}>LIVE</span>
                  <span class="vxh-ch-meta ${voiceParticipants.length ? "" : "is-empty"}" data-hub-rail-voice-count>${voiceParticipants.length || ""}</span>
                </button>
                <div class="vxh-rail-voice-users" data-hub-rail-voice-users>
                  ${renderRailVoiceUsersHtml(sec.id)}
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="vxh-rail-group">
          <div class="vxh-rail-label">REUNIONES &amp; ESTACIONES</div>
          <button type="button" class="vxh-channel-btn ${activeSpaceId === "meet" ? "is-active" : ""}" data-hub-select-space="meet">
            <span class="vxh-ch-ico">${ICONS.meet}</span>
            <span class="vxh-ch-name">VAXUR Meet</span>
            ${openMeetingRooms.length ? `<span class="vxh-ch-badge">${openMeetingRooms.length}</span>` : ""}
          </button>
          <button type="button" class="vxh-channel-btn" data-hub-nav="github">
            <span class="vxh-ch-ico">${ICONS.github}</span>
            <span class="vxh-ch-name">Estación GitHub</span>
          </button>
          <button type="button" class="vxh-channel-btn" data-hub-nav="linear">
            <span class="vxh-ch-ico">${ICONS.linear}</span>
            <span class="vxh-ch-name">Estación Linear</span>
          </button>
        </div>

        <div class="vxh-rail-group vxh-rail-team">
          <div class="vxh-rail-label">EN LÍNEA (${onlineMembers.length || 1})</div>
          <div class="vxh-rail-members">
            ${
              onlineMembers.length
                ? onlineMembers
                    .slice(0, 12)
                    .map((m) => {
                      const roomLabel = m.currentRoomId ? OFFICE_LABELS[m.currentRoomId]?.replace("VAXUR ", "") || "" : "HUB";
                      const isSelf = m.uid === myUid;
                      return `
                        <button type="button" class="vxh-member-row" ${isSelf ? "disabled" : `data-hub-dm-uid="${escapeHtml(m.uid)}" data-hub-dm-name="${escapeHtml(m.handle || m.displayName || "Miembro")}"`}>
                          <span class="vxh-live-dot"></span>
                          <span class="vxh-member-name">${escapeHtml(m.handle || m.displayName || "Miembro")}${isSelf ? " (Tú)" : ""}</span>
                          <span class="vxh-member-loc">${escapeHtml(roomLabel)}</span>
                        </button>
                      `;
                    })
                    .join("")
                : `<div class="vxh-rail-empty">Conectado al espacio</div>`
            }
          </div>
        </div>

        <div class="vxh-rail-voice-status" data-hub-rail-voice-status>
          ${renderRailVoiceStatusCardHtml()}
        </div>
      </aside>
    `;
  }

  function renderSpaceInfoTabHtml(officeId) {
    if (officeId === "global") {
      const dir = getDirectoryProfiles?.() || [];
      return `
        <div class="vxh-space-scroll">
          <div class="vxh-info-hero">
            <span class="vxh-kicker">ESQUEMA COMPLETO · VAXUR HUB</span>
            <h3>Mapa de secciones y salas de trabajo</h3>
            <p>Accede a la información, foros, pupitres, tareas y llamadas de cada sede directamente desde aquí o salta al mundo 3D cuando quieras.</p>
          </div>
          <div class="vxh-sector-grid">
            ${CAMPUS_SECTIONS.map((sec) => {
              const meta = PILLAR_META[sec.id];
              const onlineHere = dir.filter((p) => p.online && p.currentRoomId === sec.id).length;
              const taskCount = (officeTasksByRoom.get(sec.id) || []).filter((t) => t.status !== "done").length;
              return `
                <article class="vxh-sector-card">
                  <div class="vxh-sector-top">
                    <span class="vxh-kicker">${escapeHtml(meta?.kicker || sec.name)}</span>
                    <span class="vxh-mini-stat">${onlineHere} en sala · ${taskCount} tareas</span>
                  </div>
                  <h4>${escapeHtml(meta?.headline || sec.name)}</h4>
                  <p>${escapeHtml(meta?.summary || sec.subtitle)}</p>
                  <div class="vxh-sector-pills">
                    ${(meta?.stations || [])
                      .map((st) => `<span class="vxh-tag">${escapeHtml(st.shortLabel)}</span>`)
                      .join("")}
                  </div>
                  <div class="vxh-sector-actions">
                    <button type="button" class="vxh-btn vxh-btn-solid-sm" data-hub-select-space="${escapeHtml(sec.id)}">Abrir sala</button>
                    <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="enter-world-office" data-office-id="${escapeHtml(sec.id)}">Ir en 3D ↗</button>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    const sec = CAMPUS_SECTION_BY_ID[officeId];
    const meta = PILLAR_META[officeId];
    const allCfgs = getCampusConfigs?.() || getAllCampusConfigs();
    const cfg = allCfgs?.[officeId];
    const desks = cfg ? cfg.desks.slice(0, cfg.deskCount || 6) : [];
    const dir = getDirectoryProfiles?.() || [];

    return `
      <div class="vxh-space-scroll">
        <div class="vxh-info-hero">
          <div class="vxh-info-hero-row">
            <div>
              <span class="vxh-kicker">${escapeHtml(meta?.kicker || sec?.name || "")}</span>
              <h3>${escapeHtml(meta?.headline || sec?.name || "")}</h3>
              <p>${escapeHtml(meta?.summary || sec?.subtitle || "")}</p>
            </div>
            ${
              meta?.webUrl
                ? `<a class="vxh-btn vxh-btn-ghost-sm" href="${escapeHtml(meta.webUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(meta.webLabel || "Web")} ↗</a>`
                : ""
            }
          </div>
        </div>

        <section class="vxh-subblock">
          <div class="vxh-subblock-head">
            <h4>Subsecciones y módulos interactivos</h4>
            <span>Consolas de ${escapeHtml(sec?.shortName || "")}</span>
          </div>
          <div class="vxh-subsector-grid">
            ${(meta?.stations || [])
              .map(
                (st) => `
                  <button type="button" class="vxh-subsector-card" data-hub-open-station="${escapeHtml(st.id)}" data-office-id="${escapeHtml(officeId)}">
                    <strong>${escapeHtml(st.shortLabel)}</strong>
                    <span>Abrir módulo interactivo →</span>
                  </button>
                `,
              )
              .join("")}
          </div>
        </section>

        <section class="vxh-subblock">
          <div class="vxh-subblock-head">
            <h4>Puestos de trabajo (Pupitres · ${desks.length})</h4>
            <span>Sincronizados con la configuración del campus</span>
          </div>
          <div class="vxh-desks-grid">
            ${desks
              .map((desk, i) => {
                const occupant = dir.find((p) => p.online && p.currentDeskId === desk.deskId);
                return `
                  <div class="vxh-desk-card ${occupant ? "is-occupied" : ""}">
                    <div class="vxh-desk-head">
                      <span class="vxh-desk-num">Puesto ${String(i + 1).padStart(2, "0")}</span>
                      ${
                        occupant
                          ? `<span class="vxh-desk-occ"><span class="vxh-live-dot"></span>${escapeHtml(occupant.handle || occupant.displayName)}</span>`
                          : `<span class="vxh-desk-free">Libre</span>`
                      }
                    </div>
                    <div class="vxh-desk-title">${escapeHtml(desk.title || "Puesto disponible")}</div>
                    ${desk.area ? `<div class="vxh-desk-area">${escapeHtml(desk.area)}</div>` : ""}
                    ${desk.description ? `<p class="vxh-desk-desc">${escapeHtml(desk.description)}</p>` : ""}
                  </div>
                `;
              })
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  function renderSpaceTasksTabHtml(officeId) {
    if (!isAuthorizedFn?.()) {
      return renderVisitorRestrictedHtml("las tareas internas de esta sede");
    }
    const officeTasks = buildUnifiedTasks().filter((t) => t.officeId === officeId);
    const sec = CAMPUS_SECTION_BY_ID[officeId];
    return `
      <div class="vxh-space-scroll">
        ${renderTimerBarHtml()}
        <form class="vxh-quick-task-form" data-hub-space-task-form data-office-id="${escapeHtml(officeId)}">
          <input
            type="text"
            name="title"
            maxlength="140"
            class="vxh-input"
            placeholder="Añadir nueva tarea en ${escapeHtml(sec?.name || "esta sede")}…"
            required
          />
          <button type="submit" class="vxh-btn vxh-btn-solid-sm" ${creatingTask ? "disabled" : ""}>+ Crear</button>
        </form>
        <div class="vxh-task-list">
          ${
            officeTasks.length
              ? officeTasks.map((t) => renderUnifiedTaskRowHtml(t)).join("")
              : `<div class="vxh-empty-box">No hay tareas registradas en ${escapeHtml(sec?.name || "esta sede")} todavía. Crea la primera arriba.</div>`
          }
        </div>
      </div>
    `;
  }

  function renderSpaceMembersTabHtml(officeId) {
    const dir = getDirectoryProfiles?.() || [];
    const sec = CAMPUS_SECTION_BY_ID[officeId];
    const divMatch = sec?.shortName?.toLowerCase() || "";
    const filtered =
      officeId === "global"
        ? dir
        : dir.filter(
            (p) =>
              p.currentRoomId === officeId ||
              p.lastRoomId === officeId ||
              (divMatch && String(p.division || "").toLowerCase() === divMatch),
          );
    const sorted = [...filtered].sort((a, b) => Number(Boolean(b.online)) - Number(Boolean(a.online)));

    return `
      <div class="vxh-space-scroll">
        <div class="vxh-members-list">
          ${
            sorted.length
              ? sorted
                  .map((m) => {
                    const isSelf = m.uid === myUid;
                    const loc = m.currentRoomId ? OFFICE_LABELS[m.currentRoomId] || m.currentRoomId : "Campus / Hub";
                    return `
                      <div class="vxh-person-card">
                        <div class="vxh-person-id">
                          <span class="vxh-person-avatar">${escapeHtml((m.handle || m.displayName || "V").slice(0, 1).toUpperCase())}</span>
                          <div>
                            <div class="vxh-person-name">
                              ${escapeHtml(m.handle || m.displayName || "Miembro HUB")}
                              ${isSelf ? "<span class=\"vxh-tag\">Tú</span>" : ""}
                              <span class="vxh-status-badge ${m.online ? "is-on" : ""}">${m.online ? "En línea" : "Offline"}</span>
                            </div>
                            <div class="vxh-person-meta">${escapeHtml(m.division || "VAXUR")} · ${escapeHtml(loc)}${m.activeTaskTitle ? ` · ${escapeHtml(m.activeTaskTitle)}` : ""}</div>
                          </div>
                        </div>
                        ${
                          !isSelf && m.uid
                            ? `<button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-dm-uid="${escapeHtml(m.uid)}" data-hub-dm-name="${escapeHtml(m.handle || m.displayName || "Miembro")}">Mensaje</button>`
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")
              : `<div class="vxh-empty-box">Todavía no hay miembros activos en esta sección.</div>`
          }
        </div>
      </div>
    `;
  }

  function renderMeetSpaceHtml() {
    const isAuthorized = Boolean(isAuthorizedFn?.());
    if (!isAuthorized) {
      return renderVisitorRestrictedHtml("las salas de VAXUR Meet");
    }
    return `
      <div class="vxh-space-scroll">
        <div class="vxh-info-hero">
          <div class="vxh-info-hero-row">
            <div>
              <span class="vxh-kicker">VAXUR MEET · VIDEOLLAMADAS Y SALAS</span>
              <h3>Reuniones instantáneas en tiempo real</h3>
              <p>Entra a una sala abierta, introduce un código de reunión o abre el lobby completo de VAXUR Meet (hasta 8 personas con vídeo, audio y pantalla).</p>
            </div>
            <button type="button" class="vxh-btn vxh-btn-solid" data-hub-action="open-meet">Abrir VAXUR Meet →</button>
          </div>
        </div>

        <form class="vxh-quick-task-form" data-hub-meet-code-form>
          <input type="text" name="code" maxlength="24" class="vxh-input" placeholder="Código de sala (ej. VXR-421)…" />
          <button type="submit" class="vxh-btn vxh-btn-solid-sm">Entrar por código</button>
        </form>

        <section class="vxh-subblock">
          <div class="vxh-subblock-head">
            <h4>Salas abiertas ahora (${openMeetingRooms.length})</h4>
            <span>Sincronización en vivo</span>
          </div>
          <div class="vxh-task-list">
            ${
              openMeetingRooms.length
                ? openMeetingRooms
                    .map(
                      (r) => `
                        <div class="vxh-task-row">
                          <div class="vxh-task-main">
                            <div class="vxh-task-meta">
                              <span class="vxh-live-dot"></span>
                              <span class="vxh-key-tag">${escapeHtml(r.code)}</span>
                              <span>Anfitrión: ${escapeHtml(r.hostName)}</span>
                              <span>· ${r.participantCount} ${r.participantCount === 1 ? "persona" : "personas"}</span>
                              ${r.hasPassword ? `<span>· Protegida</span>` : ""}
                            </div>
                            <div class="vxh-task-title">${escapeHtml(r.title)}</div>
                          </div>
                          <div class="vxh-task-actions">
                            <button type="button" class="vxh-btn vxh-btn-solid-sm" data-hub-join-meet="${escapeHtml(r.code)}">Unirse →</button>
                          </div>
                        </div>
                      `,
                    )
                    .join("")
                : `<div class="vxh-empty-box">No hay salas abiertas en este momento. Abre VAXUR Meet para iniciar o pedir acceso a una reunión.</div>`
            }
          </div>
        </section>
      </div>
    `;
  }

  function renderVisitorRestrictedHtml(subject) {
    return `
      <div class="vxh-space-scroll">
        <div class="vxh-empty-box is-notice">
          <strong>Acceso reservado para Workers y Admins</strong>
          <p>Tu cuenta actual tiene rol de Visitante. Puedes participar libremente en <strong># general</strong> y consultar la información pública de las sedes; solicita rol <strong>WORKER</strong> a Dirección para usar ${escapeHtml(subject)}.</p>
        </div>
      </div>
    `;
  }

  function renderSpacesViewHtml() {
    const isGlobal = activeSpaceId === "global";
    const isMeet = activeSpaceId === "meet";
    const sec = !isGlobal && !isMeet ? CAMPUS_SECTION_BY_ID[activeSpaceId] : null;
    const meta = sec ? PILLAR_META[sec.id] : null;
    const isAuthorized = Boolean(isAuthorizedFn?.());

    const title = isGlobal ? "# general" : isMeet ? "VAXUR Meet" : `${meta?.num || ""} · ${sec?.name || "Sala"}`;
    const subtitle = isGlobal
      ? "Foro abierto y conversación general de todo VAXUR HUB"
      : isMeet
        ? "Salas de videollamada, permisos y enlace directo"
        : meta?.headline || sec?.subtitle || "";

    const canChatHere = isGlobal || isAuthorized;
    const officeTaskCount = sec ? buildUnifiedTasks().filter((t) => t.officeId === sec.id && t.isPending).length : 0;
    const voiceParticipantsHere = sec ? getVoiceParticipantsForOffice(sec.id) : [];
    const isConnectedHere = Boolean(sec && voiceSnapshot?.connected && voiceSnapshot?.roomId === sec.id);

    let bodyHtml = "";
    if (isMeet) {
      bodyHtml = renderMeetSpaceHtml();
    } else if (activeSpaceTab === "voice" && sec) {
      bodyHtml = renderSpaceVoiceTabHtml(sec.id);
    } else if (activeSpaceTab === "info") {
      bodyHtml = renderSpaceInfoTabHtml(activeSpaceId);
    } else if (activeSpaceTab === "tasks" && sec) {
      bodyHtml = renderSpaceTasksTabHtml(sec.id);
    } else if (activeSpaceTab === "members") {
      bodyHtml = renderSpaceMembersTabHtml(activeSpaceId);
    } else if (!canChatHere) {
      bodyHtml = renderVisitorRestrictedHtml("el chat y voz interna de esta sede");
    } else {
      bodyHtml = `
        <div class="vxh-chat-pane">
          ${
            sec
              ? `<div data-hub-voice-banner data-office-id="${escapeHtml(sec.id)}">${renderVoiceChatBannerHtml(sec.id)}</div>`
              : ""
          }
          <div class="vxh-chat-log" data-hub-chat-log>${renderChatLogInnerHtml()}</div>
          <form class="vxh-chat-composer" data-hub-chat-form autocomplete="off">
            <input
              type="text"
              name="message"
              maxlength="240"
              class="vxh-chat-input"
              placeholder="Escribe un mensaje en ${escapeHtml(isGlobal ? "# general" : `# chat-escrito · ${sec?.shortName || "esta sala"}`)}…"
              aria-label="Escribir mensaje"
            />
            <button type="submit" class="vxh-btn vxh-btn-solid-sm vxh-send-btn" aria-label="Enviar">
              ${ICONS.send}
              <span>Enviar</span>
            </button>
          </form>
        </div>
      `;
    }

    return `
      <div class="vxh-spaces-layout">
        ${renderSpacesSidebarHtml()}
        ${mobileDrawerOpen ? `<div class="vxh-rail-backdrop" data-hub-action="close-drawer"></div>` : ""}

        <section class="vxh-space-main" aria-label="Sala de trabajo activa">
          <div class="vxh-mobile-channel-strip">
            <button type="button" class="vxh-strip-pill is-menu" data-hub-action="toggle-drawer">${ICONS.channels} <span>Espacios</span></button>
            <button type="button" class="vxh-strip-pill is-back" data-hub-nav="home">← Inicio</button>
          </div>

          <header class="vxh-space-head">
            <div class="vxh-space-head-info">
              <div class="vxh-space-title-row">
                <h2>${escapeHtml(title)}</h2>
              </div>
              <p>${escapeHtml(subtitle)}</p>
            </div>
            <div class="vxh-space-head-actions">
              ${
                sec
                  ? `<div class="vxh-voice-slot" data-hub-voice-bar data-office-id="${escapeHtml(sec.id)}">${renderVoiceBarInnerHtml(sec.id)}</div>`
                  : ""
              }
              ${
                !isMeet
                  ? `<button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="${sec ? "enter-world-office" : "enter-world"}" ${sec ? `data-office-id="${escapeHtml(sec.id)}"` : ""}>
                      ${ICONS.world}
                      <span>Abrir en 3D</span>
                    </button>`
                  : ""
              }
            </div>
          </header>

          ${
            !isMeet
              ? `<div class="vxh-subtabs" role="tablist">
                  <button type="button" class="vxh-subtab ${activeSpaceTab === "chat" ? "is-active" : ""}" data-hub-space-tab="chat">${isGlobal ? "Foro / Chat" : "Chat escrito"}</button>
                  ${
                    sec
                      ? `<button type="button" class="vxh-subtab vxh-subtab-voice ${activeSpaceTab === "voice" ? "is-active" : ""} ${isConnectedHere ? "is-live-here" : ""}" data-hub-space-tab="voice">
                          ${ICONS.volume}
                          <span>Sala de voz</span>
                          <span class="vxh-subtab-count" data-hub-voice-tab-count ${voiceParticipantsHere.length > 0 ? "" : "hidden"}>${voiceParticipantsHere.length || ""}</span>
                        </button>`
                      : ""
                  }
                  <button type="button" class="vxh-subtab ${activeSpaceTab === "info" ? "is-active" : ""}" data-hub-space-tab="info">${isGlobal ? "Mapa de espacios" : "Secciones y Pupitres"}</button>
                  ${
                    sec
                      ? `<button type="button" class="vxh-subtab ${activeSpaceTab === "tasks" ? "is-active" : ""}" data-hub-space-tab="tasks">Tareas${officeTaskCount ? ` (${officeTaskCount})` : ""}</button>`
                      : ""
                  }
                  <button type="button" class="vxh-subtab ${activeSpaceTab === "members" ? "is-active" : ""}" data-hub-space-tab="members">Miembros</button>
                </div>`
              : ""
          }

          ${bodyHtml}
        </section>
      </div>
    `;
  }

  // ── VIEW 3: MIS TAREAS (UNIFIED COMMAND CENTER) ────────────────────────────
  function renderUnifiedTaskRowHtml(item) {
    const isTimerHere = Boolean(activeTimerTask && activeTimerTask.id === item.id);
    const sourceBadge =
      item.origin === "github"
        ? `<span class="vxh-src-badge is-gh">GITHUB</span>`
        : item.origin === "linear"
          ? `<span class="vxh-src-badge is-lin">LINEAR</span>`
          : `<span class="vxh-src-badge is-hq">OFICINA</span>`;

    let actionControlsHtml = "";
    if (item.origin === "github") {
      const nextState = item.isPending ? "closed" : "open";
      const busy = ghBusyKey === `gh:${item.id}`;
      actionControlsHtml = `
        <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-gh-toggle="${escapeHtml(nextState)}" data-repo="${escapeHtml(item.repo)}" data-num="${item.issueNumber}" data-busy-key="gh:${escapeHtml(item.id)}" ${busy ? "disabled" : ""}>
          ${busy ? "…" : item.isPending ? "Cerrar" : "Reabrir"}
        </button>
      `;
    } else if (item.origin === "linear") {
      const team = (linearOverview?.teams || []).find((t) => t.id === item.teamId);
      const states = team?.states || [];
      if (states.length) {
        actionControlsHtml = `
          <select class="vxh-select-sm" data-hub-lin-state-select data-issue-id="${escapeHtml(item.id)}" ${linearBusyKey === item.id ? "disabled" : ""} aria-label="Estado en Linear">
            ${states
              .map(
                (st) =>
                  `<option value="${escapeHtml(st.id)}" ${st.id === item.stateId ? "selected" : ""}>${escapeHtml(st.name)}</option>`,
              )
              .join("")}
          </select>
        `;
      } else {
        actionControlsHtml = `<span class="vxh-tag">${escapeHtml(item.stateName || "Linear")}</span>`;
      }
    } else {
      actionControlsHtml = `
        <button
          type="button"
          class="vxh-btn vxh-btn-ghost-sm vxh-status-cycle is-${escapeHtml(item.status)}"
          data-hub-fs-cycle="${escapeHtml(item.id)}"
          data-office-id="${escapeHtml(item.officeId)}"
          data-status="${escapeHtml(item.status)}"
          data-title="${escapeHtml(item.title)}"
          data-key="${escapeHtml(item.externalKey)}"
          title="Cambiar estado"
        >${escapeHtml(statusLabelEs(item.status))}</button>
      `;
    }

    const labelsHtml = (item.labels || [])
      .slice(0, 3)
      .map(
        (l) =>
          `<span class="vxh-label-chip"><i style="background:${escapeHtml(l.color || "#64748b")}"></i>${escapeHtml(l.name)}</span>`,
      )
      .join("");

    return `
      <div class="vxh-task-row ${!item.isPending ? "is-done" : ""} ${isTimerHere ? "is-active-timer" : ""}">
        <div class="vxh-task-main">
          <div class="vxh-task-meta">
            ${sourceBadge}
            <span class="vxh-key-tag">${escapeHtml(item.externalKey)}</span>
            <span class="vxh-office-tag">${escapeHtml(item.officeLabel)}</span>
            ${item.totalSeconds > 0 ? `<span>· ${escapeHtml(formatShortDuration(item.totalSeconds))}</span>` : ""}
            ${item.assigneeText ? `<span>· ${escapeHtml(item.assigneeText)}</span>` : ""}
            ${item.updatedAt ? `<span>· ${escapeHtml(formatShortDate(item.updatedAt))}</span>` : ""}
          </div>
          <div class="vxh-task-title">
            ${
              item.url
                ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
                : `<span>${escapeHtml(item.title)}</span>`
            }
          </div>
          ${labelsHtml ? `<div class="vxh-labels-row">${labelsHtml}</div>` : ""}
        </div>
        <div class="vxh-task-actions">
          ${actionControlsHtml}
          <button
            type="button"
            class="vxh-btn ${isTimerHere ? "vxh-btn-solid-sm" : "vxh-btn-ghost-sm"}"
            data-hub-start-timer="${escapeHtml(item.id)}"
            data-timer-key="${escapeHtml(item.externalKey)}"
            data-timer-title="${escapeHtml(item.title)}"
            data-timer-source="${escapeHtml(item.source)}"
            data-timer-office="${escapeHtml(item.officeId || "c-vaxur-studio")}"
            title="${isTimerHere ? "Detener cronómetro" : "Iniciar cronómetro de foco"}"
          >${isTimerHere ? "■ Parar" : "▶ Foco"}</button>
        </div>
      </div>
    `;
  }

  function renderTasksViewHtml() {
    if (!isAuthorizedFn?.()) {
      return `
        <main class="vxh-page">
          <div class="vxh-page-inner">
            <div class="vxh-page-head">
              <div>
                <span class="vxh-kicker">CONTROL DE TAREAS</span>
                <h1>Mis tareas</h1>
              </div>
            </div>
            ${renderVisitorRestrictedHtml("el gestor unificado de tareas")}
          </div>
        </main>
      `;
    }

    const allTasks = buildUnifiedTasks();
    const pendingCount = allTasks.filter((t) => t.isPending).length;
    const inProgCount = allTasks.filter((t) => t.status === "in_progress").length;
    const doneCount = allTasks.filter((t) => !t.isPending).length;
    const todaySec = getTotalTrackedSecondsToday();

    const q = taskSearchQuery.trim().toLowerCase();
    const filtered = allTasks.filter((t) => {
      if (taskSourceFilter !== "all" && t.origin !== taskSourceFilter) return false;
      if (taskOfficeFilter !== "all" && t.officeId !== taskOfficeFilter) return false;
      if (taskStatusFilter === "pending" && !t.isPending) return false;
      if (taskStatusFilter === "in_progress" && t.status !== "in_progress") return false;
      if (taskStatusFilter === "done" && t.isPending) return false;
      if (q) {
        const hay = `${t.externalKey} ${t.title} ${t.officeLabel} ${t.assigneeText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return `
      <main class="vxh-page">
        <div class="vxh-page-inner">
          <div class="vxh-page-head">
            <div>
              <span class="vxh-kicker">CONTROL UNIFICADO · OFICINAS + GITHUB + LINEAR</span>
              <h1>Mis tareas</h1>
            </div>
            <div class="vxh-page-head-actions">
              <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="refresh-all-tasks" ${ghRefreshing || linearLoading ? "disabled" : ""}>
                ${ICONS.refresh}
                <span>${ghRefreshing || linearLoading ? "Sincronizando…" : "Sincronizar"}</span>
              </button>
            </div>
          </div>

          ${renderTimerBarHtml()}

          <div class="vxh-kpi-row">
            <div class="vxh-kpi-card">
              <span class="vxh-kpi-label">Pendientes</span>
              <strong>${pendingCount}</strong>
            </div>
            <div class="vxh-kpi-card">
              <span class="vxh-kpi-label">En curso</span>
              <strong>${inProgCount}</strong>
            </div>
            <div class="vxh-kpi-card">
              <span class="vxh-kpi-label">Completadas</span>
              <strong>${doneCount}</strong>
            </div>
            <div class="vxh-kpi-card">
              <span class="vxh-kpi-label">Tiempo hoy</span>
              <strong>${escapeHtml(formatShortDuration(todaySec))}</strong>
            </div>
          </div>

          <form class="vxh-create-task-bar" data-hub-create-task-form>
            <select name="officeId" class="vxh-select" aria-label="Sede de la tarea">
              ${CAMPUS_SECTIONS.map(
                (s) =>
                  `<option value="${escapeHtml(s.id)}" ${newTaskOfficeId === s.id ? "selected" : ""}>${escapeHtml(s.name)}</option>`,
              ).join("")}
            </select>
            <input
              type="text"
              name="title"
              maxlength="140"
              class="vxh-input"
              placeholder="Nueva tarea rápida en VAXUR HUB…"
              value="${escapeHtml(newTaskTitle)}"
              required
            />
            <button type="submit" class="vxh-btn vxh-btn-solid" ${creatingTask ? "disabled" : ""}>${creatingTask ? "Guardando…" : "+ Añadir tarea"}</button>
          </form>

          <div class="vxh-filter-bar">
            <div class="vxh-pill-group" role="group" aria-label="Filtrar por origen">
              <button type="button" class="vxh-filter-pill ${taskSourceFilter === "all" ? "is-active" : ""}" data-hub-task-source="all">Todas (${allTasks.length})</button>
              <button type="button" class="vxh-filter-pill ${taskSourceFilter === "firestore" ? "is-active" : ""}" data-hub-task-source="firestore">Oficinas</button>
              <button type="button" class="vxh-filter-pill ${taskSourceFilter === "github" ? "is-active" : ""}" data-hub-task-source="github">GitHub</button>
              <button type="button" class="vxh-filter-pill ${taskSourceFilter === "linear" ? "is-active" : ""}" data-hub-task-source="linear">Linear</button>
            </div>
            <div class="vxh-filter-right">
              <select class="vxh-select-sm" data-hub-task-office-filter aria-label="Filtrar por sede">
                <option value="all" ${taskOfficeFilter === "all" ? "selected" : ""}>Todas las sedes</option>
                ${CAMPUS_SECTIONS.map(
                  (s) =>
                    `<option value="${escapeHtml(s.id)}" ${taskOfficeFilter === s.id ? "selected" : ""}>${escapeHtml(s.shortName)}</option>`,
                ).join("")}
              </select>
              <select class="vxh-select-sm" data-hub-task-status-filter aria-label="Filtrar por estado">
                <option value="pending" ${taskStatusFilter === "pending" ? "selected" : ""}>Pendientes</option>
                <option value="in_progress" ${taskStatusFilter === "in_progress" ? "selected" : ""}>En curso</option>
                <option value="done" ${taskStatusFilter === "done" ? "selected" : ""}>Completadas</option>
                <option value="all" ${taskStatusFilter === "all" ? "selected" : ""}>Todos los estados</option>
              </select>
              <input
                type="search"
                class="vxh-input vxh-search-sm"
                data-hub-task-search
                placeholder="Buscar tarea…"
                value="${escapeHtml(taskSearchQuery)}"
              />
            </div>
          </div>

          <div class="vxh-task-list">
            ${
              filtered.length
                ? filtered.map((t) => renderUnifiedTaskRowHtml(t)).join("")
                : `<div class="vxh-empty-box">No hay tareas que coincidan con este filtro. Crea una nueva arriba o sincroniza GitHub / Linear.</div>`
            }
          </div>
        </div>
      </main>
    `;
  }

  // ── VIEW 4: GITHUB DIRECT VIEW ─────────────────────────────────────────────
  function renderGitHubViewHtml() {
    if (!isAuthorizedFn?.()) {
      return `
        <main class="vxh-page">
          <div class="vxh-page-inner">
            <div class="vxh-page-head">
              <div><span class="vxh-kicker">INTEGRACIÓN DIRECTA</span><h1>GitHub</h1></div>
            </div>
            ${renderVisitorRestrictedHtml("los repositorios e issues de GitHub")}
          </div>
        </main>
      `;
    }

    const gh = getGitHubOverview?.();
    const repos = gh?.repos || [];
    const issues = gh?.issues || [];
    const pulls = gh?.pulls || [];
    const commits = gh?.recentCommits || [];

    const q = ghSearchQuery.trim().toLowerCase();
    const filteredIssues = issues.filter((i) => {
      if (ghRepoFilter !== "all" && i.repo !== ghRepoFilter) return false;
      if (!q) return true;
      return `${i.identifier} ${i.title} ${i.repo} ${i.officeLabel}`.toLowerCase().includes(q);
    });

    let contentHtml = "";
    if (ghRefreshing && !gh) {
      contentHtml = `<div class="vxh-empty-box">Conectando con GitHub…</div>`;
    } else if (gh && !gh.configured) {
      contentHtml = `
        <div class="vxh-empty-box is-notice">
          <strong>GitHub pendiente de token en el servidor</strong>
          <p>${escapeHtml(gh.error || "Configura GITHUB_TOKEN en el servidor para sincronizar tus repositorios, issues y commits.")}</p>
          <a class="vxh-btn vxh-btn-solid-sm" href="https://github.com" target="_blank" rel="noopener noreferrer">Abrir GitHub.com ↗</a>
        </div>
      `;
    } else if (ghTab === "repos") {
      contentHtml = `
        <div class="vxh-sector-grid">
          ${
            repos.length
              ? repos
                  .map((r) => {
                    const sec = r.officeId ? CAMPUS_SECTION_BY_ID[r.officeId] : null;
                    return `
                      <article class="vxh-sector-card">
                        <div class="vxh-sector-top">
                          <span class="vxh-key-tag">${escapeHtml(r.fullName)}</span>
                          <span class="vxh-tag">${r.private ? "Privado" : "Público"}</span>
                        </div>
                        <p>${escapeHtml(r.description || "Repositorio activo conectado al equipo VAXUR.")}</p>
                        <div class="vxh-sector-pills">
                          <span class="vxh-tag">Rama ${escapeHtml(r.defaultBranch || "main")}</span>
                          <span class="vxh-tag">${r.openIssuesCount || 0} abiertos</span>
                          ${sec ? `<span class="vxh-tag">${escapeHtml(sec.shortName)}</span>` : ""}
                        </div>
                        <div class="vxh-sector-actions">
                          <a class="vxh-btn vxh-btn-solid-sm" href="${escapeHtml(r.htmlUrl)}" target="_blank" rel="noopener noreferrer">Abrir repo ↗</a>
                          ${
                            sec
                              ? `<button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-open-space="${escapeHtml(sec.id)}">Ir a ${escapeHtml(sec.shortName)}</button>`
                              : ""
                          }
                        </div>
                      </article>
                    `;
                  })
                  .join("")
              : `<div class="vxh-empty-box">No se encontraron repositorios conectados.</div>`
          }
        </div>
      `;
    } else if (ghTab === "activity") {
      contentHtml = `
        <section class="vxh-subblock">
          <div class="vxh-subblock-head">
            <h4>Pull Requests (${pulls.length})</h4>
          </div>
          <div class="vxh-task-list">
            ${
              pulls.length
                ? pulls
                    .slice(0, 14)
                    .map(
                      (pr) => `
                        <div class="vxh-task-row">
                          <div class="vxh-task-main">
                            <div class="vxh-task-meta">
                              <span class="vxh-src-badge is-gh">PR</span>
                              <span class="vxh-key-tag">${escapeHtml(pr.repo)} #${pr.number}</span>
                              <span>${escapeHtml(pr.author || "")}</span>
                              ${pr.updatedAt ? `<span>· ${escapeHtml(formatShortDate(pr.updatedAt))}</span>` : ""}
                            </div>
                            <div class="vxh-task-title">
                              <a href="${escapeHtml(pr.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(pr.title)}</a>
                            </div>
                          </div>
                          <div class="vxh-task-actions">
                            <span class="vxh-tag">${escapeHtml(pr.state || "open")}</span>
                          </div>
                        </div>
                      `,
                    )
                    .join("")
                : `<div class="vxh-empty-box">Sin Pull Requests recientes.</div>`
            }
          </div>
        </section>

        <section class="vxh-subblock">
          <div class="vxh-subblock-head">
            <h4>Commits recientes (${commits.length})</h4>
          </div>
          <div class="vxh-task-list">
            ${
              commits.length
                ? commits
                    .slice(0, 16)
                    .map(
                      (c) => `
                        <div class="vxh-task-row">
                          <div class="vxh-task-main">
                            <div class="vxh-task-meta">
                              <span class="vxh-key-tag">${escapeHtml(c.repo)}</span>
                              <span class="vxh-tag">${escapeHtml((c.sha || "").slice(0, 7))}</span>
                              <span>${escapeHtml(c.author || "")}</span>
                              ${c.date ? `<span>· ${escapeHtml(formatShortDate(c.date))}</span>` : ""}
                            </div>
                            <div class="vxh-task-title">
                              <a href="${escapeHtml(c.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.message)}</a>
                            </div>
                          </div>
                        </div>
                      `,
                    )
                    .join("")
                : `<div class="vxh-empty-box">Sin commits recientes en esta vista.</div>`
            }
          </div>
        </section>
      `;
    } else {
      contentHtml = `
        <div class="vxh-filter-bar">
          <input
            type="search"
            class="vxh-input"
            data-hub-gh-search
            placeholder="Buscar issue por título, #número o repositorio…"
            value="${escapeHtml(ghSearchQuery)}"
          />
          <select class="vxh-select-sm" data-hub-gh-repo-filter aria-label="Filtrar repositorio">
            <option value="all" ${ghRepoFilter === "all" ? "selected" : ""}>Todos los repos (${repos.length})</option>
            ${repos
              .map(
                (r) =>
                  `<option value="${escapeHtml(r.fullName)}" ${ghRepoFilter === r.fullName ? "selected" : ""}>${escapeHtml(r.fullName)}</option>`,
              )
              .join("")}
          </select>
        </div>
        <div class="vxh-task-list">
          ${
            filteredIssues.length
              ? filteredIssues
                  .map((i) =>
                    renderUnifiedTaskRowHtml({
                      id: String(i.id),
                      origin: "github",
                      source: "github",
                      externalKey: `${i.repo} ${i.identifier}`,
                      repo: i.repo,
                      issueNumber: i.number,
                      title: i.title,
                      officeId: i.officeId || "",
                      officeLabel: i.officeLabel || "GitHub",
                      status: i.isPending ? "todo" : "done",
                      isPending: Boolean(i.isPending),
                      totalSeconds: 0,
                      url: i.htmlUrl || "",
                      labels: i.labels || [],
                      assigneeText: i.assignees?.length ? `@${i.assignees.join(", @")}` : "",
                      updatedAt: i.updatedAt || "",
                    }),
                  )
                  .join("")
              : `<div class="vxh-empty-box">No hay issues en GitHub para este filtro.</div>`
          }
        </div>
      `;
    }

    return `
      <main class="vxh-page">
        <div class="vxh-page-inner">
          <div class="vxh-page-head">
            <div>
              <span class="vxh-kicker">ESTACIÓN GITHUB · ACCESO DIRECTO</span>
              <h1>GitHub${gh?.viewer?.login ? ` · @${escapeHtml(gh.viewer.login)}` : ""}</h1>
            </div>
            <div class="vxh-page-head-actions">
              <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="refresh-github" ${ghRefreshing ? "disabled" : ""}>
                ${ICONS.refresh}
                <span>${ghRefreshing ? "Actualizando…" : "Actualizar"}</span>
              </button>
              <button type="button" class="vxh-btn vxh-btn-solid-sm" data-hub-action="open-orbital-github">Vista completa ↗</button>
            </div>
          </div>

          <div class="vxh-subtabs" role="tablist">
            <button type="button" class="vxh-subtab ${ghTab === "issues" ? "is-active" : ""}" data-hub-gh-tab="issues">Issues (${issues.length})</button>
            <button type="button" class="vxh-subtab ${ghTab === "repos" ? "is-active" : ""}" data-hub-gh-tab="repos">Repositorios (${repos.length})</button>
            <button type="button" class="vxh-subtab ${ghTab === "activity" ? "is-active" : ""}" data-hub-gh-tab="activity">PRs y Commits</button>
          </div>

          ${contentHtml}
        </div>
      </main>
    `;
  }

  // ── VIEW 5: LINEAR DIRECT VIEW ─────────────────────────────────────────────
  function renderLinearViewHtml() {
    if (!isAuthorizedFn?.()) {
      return `
        <main class="vxh-page">
          <div class="vxh-page-inner">
            <div class="vxh-page-head">
              <div><span class="vxh-kicker">INTEGRACIÓN DIRECTA</span><h1>Linear</h1></div>
            </div>
            ${renderVisitorRestrictedHtml("los issues y ciclos de Linear")}
          </div>
        </main>
      `;
    }

    const lin = linearOverview;
    const allIssues = lin?.issues || [];
    const myIssues = lin?.myIssues || [];
    const cycles = lin?.cycles || [];
    const projects = lin?.projects || [];
    const q = linearSearchQuery.trim().toLowerCase();

    const baseList = linearTab === "mine" ? myIssues : allIssues;
    const filtered = baseList.filter((i) => {
      if (!q) return true;
      return `${i.identifier} ${i.title} ${i.teamName} ${i.stateName} ${i.projectName}`.toLowerCase().includes(q);
    });

    let contentHtml = "";
    if (linearLoading && !lin) {
      contentHtml = `<div class="vxh-empty-box">Conectando con Linear…</div>`;
    } else if (lin && !lin.configured) {
      contentHtml = `
        <div class="vxh-empty-box is-notice">
          <strong>Conecta Linear al servidor de VAXUR HUB</strong>
          <p>${escapeHtml(lin.error || "Configura LINEAR_API_KEY en el servidor para ver y actualizar tus issues, ciclos y proyectos de Linear directamente desde aquí.")}</p>
          <a class="vxh-btn vxh-btn-solid-sm" href="https://linear.app" target="_blank" rel="noopener noreferrer">Abrir Linear.app ↗</a>
        </div>
      `;
    } else if (lin && !lin.ok) {
      contentHtml = `
        <div class="vxh-empty-box is-notice">
          <strong>Error al consultar Linear</strong>
          <p>${escapeHtml(lin.error || "No se pudo sincronizar con la API de Linear.")}</p>
        </div>
      `;
    } else if (linearTab === "cycles") {
      contentHtml = `
        <section class="vxh-subblock">
          <div class="vxh-subblock-head"><h4>Ciclos activos (${cycles.length})</h4></div>
          <div class="vxh-sector-grid">
            ${
              cycles.length
                ? cycles
                    .map(
                      (c) => `
                        <article class="vxh-sector-card">
                          <div class="vxh-sector-top">
                            <span class="vxh-key-tag">${escapeHtml(c.teamKey || c.teamName || "CYCLE")}</span>
                            <strong>${c.progress || 0}%</strong>
                          </div>
                          <h4>${escapeHtml(c.name)}</h4>
                          <div class="vxh-prog-track"><div class="vxh-prog-fill" style="width:${Math.max(0, Math.min(100, c.progress || 0))}%"></div></div>
                          <div class="vxh-task-meta">${c.startsAt ? escapeHtml(formatShortDate(c.startsAt)) : ""} ${c.endsAt ? `→ ${escapeHtml(formatShortDate(c.endsAt))}` : ""}</div>
                        </article>
                      `,
                    )
                    .join("")
                : `<div class="vxh-empty-box">Sin ciclos activos en Linear.</div>`
            }
          </div>
        </section>

        <section class="vxh-subblock">
          <div class="vxh-subblock-head"><h4>Proyectos (${projects.length})</h4></div>
          <div class="vxh-sector-grid">
            ${
              projects.length
                ? projects
                    .map(
                      (p) => `
                        <article class="vxh-sector-card">
                          <div class="vxh-sector-top">
                            <span class="vxh-tag">${escapeHtml(p.state || "Proyecto")}</span>
                            <strong>${p.progress || 0}%</strong>
                          </div>
                          <h4>${escapeHtml(p.name)}</h4>
                          <div class="vxh-prog-track"><div class="vxh-prog-fill" style="width:${Math.max(0, Math.min(100, p.progress || 0))}%"></div></div>
                          <div class="vxh-sector-actions">
                            ${p.url ? `<a class="vxh-btn vxh-btn-ghost-sm" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Abrir en Linear ↗</a>` : ""}
                          </div>
                        </article>
                      `,
                    )
                    .join("")
                : `<div class="vxh-empty-box">Sin proyectos activos en Linear.</div>`
            }
          </div>
        </section>
      `;
    } else {
      contentHtml = `
        <div class="vxh-filter-bar">
          <input
            type="search"
            class="vxh-input"
            data-hub-lin-search
            placeholder="Buscar issue por identificador, título o proyecto…"
            value="${escapeHtml(linearSearchQuery)}"
          />
        </div>
        <div class="vxh-task-list">
          ${
            filtered.length
              ? filtered
                  .map((i) => {
                    const row = renderUnifiedTaskRowHtml({
                      id: String(i.id),
                      origin: "linear",
                      source: "linear",
                      externalKey: i.identifier || "LIN",
                      title: i.title,
                      officeId: i.officeId || "",
                      officeLabel: i.officeLabel || i.teamName || "Linear",
                      status: !i.isPending ? "done" : i.stateType === "started" ? "in_progress" : "todo",
                      isPending: Boolean(i.isPending),
                      stateId: i.stateId,
                      stateName: i.stateName,
                      stateColor: i.stateColor,
                      teamId: i.teamId,
                      totalSeconds: 0,
                      url: i.url || "",
                      labels: i.labels || [],
                      assigneeText: i.assigneeName || "",
                      updatedAt: i.updatedAt || "",
                    });
                    const isCommenting = linearCommentTargetId === i.id;
                    return `
                      <div class="vxh-lin-item-wrap">
                        ${row}
                        <div class="vxh-lin-comment-bar">
                          ${
                            isCommenting
                              ? `<form class="vxh-quick-task-form" data-hub-lin-comment-form data-issue-id="${escapeHtml(i.id)}">
                                  <input type="text" name="body" maxlength="1000" class="vxh-input" placeholder="Escribir comentario en ${escapeHtml(i.identifier)}…" value="${escapeHtml(linearCommentDraft)}" required />
                                  <button type="submit" class="vxh-btn vxh-btn-solid-sm" ${linearBusyKey === `cmt:${i.id}` ? "disabled" : ""}>Enviar</button>
                                  <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-lin-comment-cancel>Cancelar</button>
                                </form>`
                              : `<button type="button" class="vxh-text-link" data-hub-lin-comment-open="${escapeHtml(i.id)}">+ Comentar en ${escapeHtml(i.identifier)}</button>`
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join("")
              : `<div class="vxh-empty-box">No hay issues en Linear con este filtro.</div>`
          }
        </div>
      `;
    }

    const linearAppUrl = lin?.organization?.urlKey
      ? `https://linear.app/${encodeURIComponent(lin.organization.urlKey)}`
      : "https://linear.app";

    return `
      <main class="vxh-page">
        <div class="vxh-page-inner">
          <div class="vxh-page-head">
            <div>
              <span class="vxh-kicker">ESTACIÓN LINEAR · ACCESO DIRECTO</span>
              <h1>Linear${lin?.organization?.name ? ` · ${escapeHtml(lin.organization.name)}` : ""}</h1>
            </div>
            <div class="vxh-page-head-actions">
              <button type="button" class="vxh-btn vxh-btn-ghost-sm" data-hub-action="refresh-linear" ${linearLoading ? "disabled" : ""}>
                ${ICONS.refresh}
                <span>${linearLoading ? "Actualizando…" : "Actualizar"}</span>
              </button>
              <a class="vxh-btn vxh-btn-solid-sm" href="${escapeHtml(linearAppUrl)}" target="_blank" rel="noopener noreferrer">Abrir Linear ↗</a>
            </div>
          </div>

          <div class="vxh-subtabs" role="tablist">
            <button type="button" class="vxh-subtab ${linearTab === "mine" ? "is-active" : ""}" data-hub-lin-tab="mine">Mis issues (${myIssues.length})</button>
            <button type="button" class="vxh-subtab ${linearTab === "all" ? "is-active" : ""}" data-hub-lin-tab="all">Todos (${allIssues.length})</button>
            <button type="button" class="vxh-subtab ${linearTab === "cycles" ? "is-active" : ""}" data-hub-lin-tab="cycles">Ciclos y Proyectos</button>
          </div>

          ${contentHtml}
        </div>
      </main>
    `;
  }

  // ── Master Render & Micro-Interaction Bindings ─────────────────────────────
  let scrollCleanup = null;
  function detachScrollObserver() {
    if (scrollCleanup) {
      try {
        scrollCleanup();
      } catch {
        // ignore
      }
      scrollCleanup = null;
    }
  }

  function attachGuidedScrollObserver() {
    detachScrollObserver();
    const scroller = rootEl.querySelector(".vxh-page, .vxh-space-scroll, .vxh-chat-log, .vxh-home");
    const barEl = rootEl.querySelector("[data-hub-scroll-bar]");
    const topbarEl = rootEl.querySelector(".vxh-topbar");
    if (!scroller) return;

    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const ratio = maxScroll > 4 ? Math.max(0, Math.min(1, scroller.scrollTop / maxScroll)) : 0;
      if (barEl) {
        barEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
        barEl.style.opacity = maxScroll > 12 ? "1" : "0";
      }
      if (topbarEl) {
        topbarEl.classList.toggle("is-scrolled", scroller.scrollTop > 8);
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(syncScroll);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    syncScroll();
    scrollCleanup = () => {
      scroller.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }

  function render() {
    if (!openState) return;
    let viewHtml = "";
    if (activeView === "spaces") {
      viewHtml = renderSpacesViewHtml();
    } else if (activeView === "tasks") {
      viewHtml = renderTasksViewHtml();
    } else if (activeView === "github") {
      viewHtml = renderGitHubViewHtml();
    } else if (activeView === "linear") {
      viewHtml = renderLinearViewHtml();
    } else {
      viewHtml = renderHomeViewHtml();
    }

    rootEl.innerHTML = `
      <div class="vx-hub-neon-bg" aria-hidden="true">
        <span class="vxh-orb vxh-orb-1"></span>
        <span class="vxh-orb vxh-orb-2"></span>
        <span class="vxh-orb vxh-orb-3"></span>
        <span class="vxh-orb vxh-orb-4"></span>
        <span class="vxh-neon-beam"></span>
        <span class="vxh-cursor-halo" data-hub-cursor-halo></span>
      </div>
      <div class="vxh-shell-inner" data-hub-view="${escapeHtml(activeView)}">
        ${renderTopbarHtml()}
        <div class="vxh-scroll-rail" aria-hidden="true"><span class="vxh-scroll-bar" data-hub-scroll-bar></span></div>
        ${viewHtml}
      </div>
    `;

    // Auto-scroll chat to bottom immediately on space view mount
    for (const logEl of rootEl.querySelectorAll("[data-hub-chat-log]")) {
      logEl.scrollTop = logEl.scrollHeight;
    }
    syncVoiceVideoStreams();
    attachGuidedScrollObserver();
  }

  // ── Navigation Helpers ─────────────────────────────────────────────────────
  function navigateView(nextView, { spaceId = null, spaceTab = null, pushUrl = true } = {}) {
    activeView = nextView || "home";
    mobileDrawerOpen = false;
    if (spaceId) {
      activeSpaceId = spaceId;
      activeSpaceTab = spaceTab || "chat";
    }
    syncSpaceChatListener();

    // Lazy-refresh external integrations on first visit or when stale (>90s)
    const now = Date.now();
    if (activeView === "linear" || activeView === "tasks") {
      if (!linearOverview || now - linearLastFetchMs > 90_000) {
        void refreshLinearData({ silent: true });
      }
    }
    if (activeView === "github" || activeView === "tasks") {
      if (!getGitHubOverview?.()) {
        void refreshGitHubData({ silent: true });
      }
    }
    if (activeView === "tasks" && !mySessions.length) {
      void refreshMySessions();
    }

    render();

    if (pushUrl) {
      const routeMap = {
        home: "/",
        spaces: "/salas",
        tasks: "/tareas",
        github: "/github",
        linear: "/linear",
      };
      onRouteChange?.(routeMap[activeView] || "/");
    }
  }

  // ── Delegated Event Handling ───────────────────────────────────────────────
  rootEl.addEventListener("click", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;

    const spaceShortcut = target.closest("[data-hub-open-space]");
    if (spaceShortcut) {
      ev.stopPropagation();
      const sid = spaceShortcut.dataset.hubOpenSpace || "global";
      navigateView("spaces", { spaceId: sid, pushUrl: true });
      return;
    }

    const selectSpace = target.closest("[data-hub-select-space]");
    if (selectSpace) {
      const sid = selectSpace.dataset.hubSelectSpace || "global";
      const targetTab = selectSpace.dataset.hubTargetTab || "chat";
      activeSpaceId = sid;
      activeSpaceTab = sid === "global" || sid === "meet" ? "chat" : targetTab;
      mobileDrawerOpen = false;
      syncSpaceChatListener();
      render();
      return;
    }

    const focusScreenBtn = target.closest("[data-hub-focus-screen]");
    if (focusScreenBtn) {
      selectedScreenPeerId = focusScreenBtn.dataset.hubFocusScreen || "";
      lastScreenStageSig = "";
      patchVoiceUiSurgically();
      return;
    }

    const spaceTabBtn = target.closest("[data-hub-space-tab]");
    if (spaceTabBtn) {
      activeSpaceTab = spaceTabBtn.dataset.hubSpaceTab || "chat";
      render();
      return;
    }

    const openStationBtn = target.closest("[data-hub-open-station]");
    if (openStationBtn) {
      const stId = openStationBtn.dataset.hubOpenStation;
      const offId = openStationBtn.dataset.officeId;
      if (stId && offId) onOpenStationConsole?.(offId, stId);
      return;
    }

    const joinMeetBtn = target.closest("[data-hub-join-meet]");
    if (joinMeetBtn) {
      const code = joinMeetBtn.dataset.hubJoinMeet || "";
      onOpenMeetingHall?.({ code });
      return;
    }

    const dmBtn = target.closest("[data-hub-dm-uid]");
    if (dmBtn) {
      const uid = dmBtn.dataset.hubDmUid;
      const name = dmBtn.dataset.hubDmName || "Miembro HUB";
      if (uid) onOpenDirectChat?.(uid, name);
      return;
    }

    const taskSourceBtn = target.closest("[data-hub-task-source]");
    if (taskSourceBtn) {
      taskSourceFilter = taskSourceBtn.dataset.hubTaskSource || "all";
      render();
      return;
    }

    const ghTabBtn = target.closest("[data-hub-gh-tab]");
    if (ghTabBtn) {
      ghTab = ghTabBtn.dataset.hubGhTab || "issues";
      render();
      return;
    }

    const linTabBtn = target.closest("[data-hub-lin-tab]");
    if (linTabBtn) {
      linearTab = linTabBtn.dataset.hubLinTab || "mine";
      render();
      return;
    }

    const ghToggle = target.closest("[data-hub-gh-toggle]");
    if (ghToggle) {
      void handleToggleGitHubIssue(
        ghToggle.dataset.repo,
        ghToggle.dataset.num,
        ghToggle.dataset.hubGhToggle,
        ghToggle.dataset.busyKey,
      );
      return;
    }

    const fsCycle = target.closest("[data-hub-fs-cycle]");
    if (fsCycle) {
      void handleCycleFirestoreTask(
        fsCycle.dataset.hubFsCycle,
        fsCycle.dataset.officeId,
        fsCycle.dataset.status,
        fsCycle.dataset.title,
        fsCycle.dataset.key,
      );
      return;
    }

    const timerBtn = target.closest("[data-hub-start-timer]");
    if (timerBtn) {
      void startFocusTimerOnTask({
        id: timerBtn.dataset.hubStartTimer,
        externalKey: timerBtn.dataset.timerKey,
        title: timerBtn.dataset.timerTitle,
        source: timerBtn.dataset.timerSource,
        officeId: timerBtn.dataset.timerOffice,
      });
      return;
    }

    const linCmtOpen = target.closest("[data-hub-lin-comment-open]");
    if (linCmtOpen) {
      linearCommentTargetId = linCmtOpen.dataset.hubLinCommentOpen || "";
      linearCommentDraft = "";
      render();
      return;
    }

    if (target.closest("[data-hub-lin-comment-cancel]")) {
      linearCommentTargetId = "";
      linearCommentDraft = "";
      render();
      return;
    }

    const actionEl = target.closest("[data-hub-action]");
    if (actionEl) {
      const act = actionEl.dataset.hubAction;
      if (act === "enter-world") {
        close({ pushUrl: false });
        onEnterWorld?.({ officeId: null });
        return;
      }
      if (act === "enter-world-office") {
        const offId = actionEl.dataset.officeId || null;
        close({ pushUrl: false });
        onEnterWorld?.({ officeId: offId });
        return;
      }
      if (act === "open-profile") {
        onOpenProfile?.();
        return;
      }
      if (act === "open-team") {
        onOpenTeamDrawer?.();
        return;
      }
      if (act === "open-admin") {
        onOpenAdmin?.();
        return;
      }
      if (act === "open-meet") {
        onOpenMeetingHall?.({ code: "" });
        return;
      }
      if (act === "open-orbital-github") {
        onOpenOrbitalGithub?.();
        return;
      }
      if (act === "toggle-drawer") {
        mobileDrawerOpen = !mobileDrawerOpen;
        render();
        return;
      }
      if (act === "close-drawer") {
        mobileDrawerOpen = false;
        render();
        return;
      }
      if (act === "voice-join") {
        const offId = actionEl.dataset.officeId;
        if (offId) {
          activeSpaceId = offId;
          activeSpaceTab = "voice";
          mobileDrawerOpen = false;
          syncSpaceChatListener();
          void voiceManager?.joinRoom?.(offId, OFFICE_LABELS[offId] || "Oficina VAXUR", {
            hubMode: true,
          });
          render();
        }
        return;
      }
      if (act === "voice-mute") {
        void voiceManager?.toggleMute?.();
        return;
      }
      if (act === "voice-deafen") {
        voiceManager?.toggleDeafen?.();
        return;
      }
      if (act === "voice-screen") {
        void voiceManager?.toggleScreenShare?.();
        return;
      }
      if (act === "voice-stop-screen") {
        void voiceManager?.stopScreenShare?.();
        return;
      }
      if (act === "voice-toggle-chat") {
        voiceSideChatOpen = !voiceSideChatOpen;
        render();
        return;
      }
      if (act === "voice-fullscreen-screen") {
        const frame =
          rootEl.querySelector("[data-hub-screen-stage-card]") ||
          rootEl.querySelector("[data-hub-screen-video]");
        if (frame) {
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          } else {
            frame.requestFullscreen?.().catch(() => {});
          }
        }
        return;
      }
      if (act === "voice-goto-active") {
        if (voiceSnapshot?.roomId) {
          navigateView("spaces", {
            spaceId: voiceSnapshot.roomId,
            spaceTab: "voice",
            pushUrl: true,
          });
        }
        return;
      }
      if (act === "voice-leave") {
        voiceManager?.leaveRoom?.(false);
        return;
      }
      if (act === "stop-timer") {
        void finalizeActiveTimer();
        return;
      }
      if (act === "refresh-all-tasks") {
        void Promise.allSettled([
          refreshGitHubData({ silent: false }),
          refreshLinearData({ silent: false }),
          refreshMySessions(),
        ]);
        return;
      }
      if (act === "refresh-github") {
        void refreshGitHubData({ silent: false });
        return;
      }
      if (act === "refresh-linear") {
        void refreshLinearData({ silent: false });
        return;
      }
    }

    const navEl = target.closest("[data-hub-nav]");
    if (navEl && !target.closest("[data-stop-card-nav]")) {
      navigateView(navEl.dataset.hubNav, { pushUrl: true });
    }
  });

  rootEl.addEventListener("change", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;

    if (target.matches("[data-hub-task-office-filter]")) {
      taskOfficeFilter = target.value || "all";
      render();
      return;
    }
    if (target.matches("[data-hub-task-status-filter]")) {
      taskStatusFilter = target.value || "pending";
      render();
      return;
    }
    if (target.matches("[data-hub-gh-repo-filter]")) {
      ghRepoFilter = target.value || "all";
      render();
      return;
    }
    if (target.matches("[data-hub-lin-state-select]")) {
      const issueId = target.dataset.issueId;
      const stateId = target.value;
      if (issueId && stateId) void handleUpdateLinearState(issueId, stateId);
    }
  });

  rootEl.addEventListener("input", (ev) => {
    const target = ev.target;
    if (!(target instanceof HTMLInputElement)) return;

    if (target.matches("[data-hub-task-search]")) {
      const pos = target.selectionStart;
      taskSearchQuery = target.value;
      render();
      const nextInp = rootEl.querySelector("[data-hub-task-search]");
      if (nextInp) {
        nextInp.focus();
        try {
          nextInp.setSelectionRange(pos, pos);
        } catch {
          // ignore
        }
      }
      return;
    }
    if (target.matches("[data-hub-gh-search]")) {
      const pos = target.selectionStart;
      ghSearchQuery = target.value;
      render();
      const nextInp = rootEl.querySelector("[data-hub-gh-search]");
      if (nextInp) {
        nextInp.focus();
        try {
          nextInp.setSelectionRange(pos, pos);
        } catch {
          // ignore
        }
      }
      return;
    }
    if (target.matches("[data-hub-lin-search]")) {
      const pos = target.selectionStart;
      linearSearchQuery = target.value;
      render();
      const nextInp = rootEl.querySelector("[data-hub-lin-search]");
      if (nextInp) {
        nextInp.focus();
        try {
          nextInp.setSelectionRange(pos, pos);
        } catch {
          // ignore
        }
      }
    }
  });

  rootEl.addEventListener("submit", (ev) => {
    const form = ev.target;
    if (!(form instanceof HTMLFormElement)) return;
    ev.preventDefault();

    if (form.matches("[data-hub-chat-form]")) {
      const inp = form.querySelector('input[name="message"]');
      const val = inp?.value || "";
      if (inp) inp.value = "";
      if (val.trim()) void handleSendSpaceChat(val);
      return;
    }

    if (form.matches("[data-hub-create-task-form]")) {
      const offSel = form.querySelector('select[name="officeId"]');
      const titleInp = form.querySelector('input[name="title"]');
      newTaskOfficeId = offSel?.value || "c-vaxur-studio";
      const titleVal = titleInp?.value || "";
      if (titleVal.trim()) void handleCreateFirestoreTask(newTaskOfficeId, titleVal);
      return;
    }

    if (form.matches("[data-hub-space-task-form]")) {
      const offId = form.dataset.officeId || "c-vaxur-studio";
      const titleInp = form.querySelector('input[name="title"]');
      const titleVal = titleInp?.value || "";
      if (titleInp) titleInp.value = "";
      if (titleVal.trim()) void handleCreateFirestoreTask(offId, titleVal);
      return;
    }

    if (form.matches("[data-hub-meet-code-form]")) {
      const codeInp = form.querySelector('input[name="code"]');
      const code = (codeInp?.value || "").trim();
      onOpenMeetingHall?.({ code });
      return;
    }

    if (form.matches("[data-hub-lin-comment-form]")) {
      const issueId = form.dataset.issueId || "";
      const bodyInp = form.querySelector('input[name="body"]');
      const body = bodyInp?.value || "";
      if (issueId && body.trim()) void handleAddLinearComment(issueId, body);
    }
  });

  // ── Pointer-Tracked Halos & Fluorescent Pink Tactile Micro-Interactions ────
  const prefersFinePointer =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  let haloRafId = 0;
  let lastPointerEvent = null;
  let hoveredHaloEl = null;

  function updatePointerHaloFrame() {
    haloRafId = 0;
    const ev = lastPointerEvent;
    if (!ev || !openState) return;
    const ambientHalo = rootEl.querySelector("[data-hub-cursor-halo]");
    if (ambientHalo) {
      ambientHalo.style.transform = `translate3d(${Math.round(ev.clientX)}px, ${Math.round(ev.clientY)}px, 0)`;
      ambientHalo.style.opacity = "1";
    }
    const card =
      ev.target instanceof Element
        ? ev.target.closest(".vxh-game-item, .vxh-sector-card, .vxh-subsector-card, .vxh-task-row, .vxh-mini-btn")
        : null;
    if (hoveredHaloEl && hoveredHaloEl !== card) {
      hoveredHaloEl.classList.remove("is-halo-hot");
    }
    hoveredHaloEl = card;
    if (card) {
      const rect = card.getBoundingClientRect();
      const rx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const ry = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      card.style.setProperty("--vxh-px", `${rx.toFixed(1)}%`);
      card.style.setProperty("--vxh-py", `${ry.toFixed(1)}%`);
      card.classList.add("is-halo-hot");
    }
  }

  if (prefersFinePointer) {
    rootEl.addEventListener(
      "pointermove",
      (ev) => {
        if (!openState || ev.pointerType === "touch") return;
        lastPointerEvent = ev;
        if (!haloRafId) haloRafId = requestAnimationFrame(updatePointerHaloFrame);
      },
      { passive: true },
    );
    rootEl.addEventListener("pointerleave", () => {
      if (hoveredHaloEl) {
        hoveredHaloEl.classList.remove("is-halo-hot");
        hoveredHaloEl = null;
      }
      const ambientHalo = rootEl.querySelector("[data-hub-cursor-halo]");
      if (ambientHalo) ambientHalo.style.opacity = "0";
    });
  }

  // Tactile tap / click halo ring (surgical fluorescent pink on signature actions)
  function spawnTapHalo(el, clientX, clientY, isPink = false) {
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    const rect = el.getBoundingClientRect();
    const x = Number.isFinite(clientX) && clientX > 0 ? clientX - rect.left : rect.width * 0.5;
    const y = Number.isFinite(clientY) && clientY > 0 ? clientY - rect.top : rect.height * 0.5;
    const ring = document.createElement("span");
    ring.className = `vxh-tap-halo ${isPink ? "is-pink" : ""}`;
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    el.appendChild(ring);
    window.setTimeout(() => ring.remove(), 460);
  }

  rootEl.addEventListener(
    "pointerdown",
    (ev) => {
      if (!openState || !(ev.target instanceof Element)) return;
      const interactive = ev.target.closest(
        ".vxh-game-item, .vxh-mini-btn, .vxh-brand-btn, .vxh-btn, .vxh-subtab, .vxh-channel-btn, .vxh-subsector-card",
      );
      if (!interactive) return;
      const usePink = Boolean(
        interactive.matches(".is-world, .vxh-mini-btn, .vxh-brand-btn, .vxh-btn-voice, .vxh-subtab") ||
          interactive.dataset?.haloAccent === "pink",
      );
      spawnTapHalo(interactive, ev.clientX, ev.clientY, usePink);
    },
    { passive: true },
  );

  // Video-game start-screen keyboard shortcuts (desktop power-users, guarded when typing)
  window.addEventListener("keydown", (ev) => {
    if (!openState) return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const activeEl = document.activeElement;
    const tag = activeEl?.tagName?.toUpperCase() || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.querySelector("dialog[open]")) return;
    if (
      document.body?.dataset?.adminOpen === "1" ||
      document.body?.dataset?.meetOpen === "1" ||
      document.body?.dataset?.stationOpen === "1" ||
      document.body?.dataset?.linearOpen === "1"
    ) {
      return;
    }

    if (ev.key === "Escape") {
      if (mobileDrawerOpen) {
        ev.preventDefault();
        mobileDrawerOpen = false;
        render();
      } else if (activeView !== "home") {
        ev.preventDefault();
        navigateView("home", { pushUrl: true });
      }
      return;
    }

    if (activeView === "home") {
      if (ev.key === "1") {
        ev.preventDefault();
        close({ pushUrl: false });
        onEnterWorld?.({ officeId: null });
      } else if (ev.key === "2") {
        ev.preventDefault();
        navigateView("spaces", { pushUrl: true });
      } else if (ev.key === "3") {
        ev.preventDefault();
        navigateView("tasks", { pushUrl: true });
      }
    }
  });

  // Live Madrid clock ticker (authentic vaxur.es telemetry, surgical DOM update only)
  let madridClockTimer = null;
  function startMadridClock() {
    if (madridClockTimer) clearInterval(madridClockTimer);
    madridClockTimer = setInterval(() => {
      if (!openState) return;
      const clockText = formatMadridClock();
      for (const el of rootEl.querySelectorAll("[data-hub-madrid-clock]")) {
        el.textContent = clockText;
      }
    }, 20_000);
  }
  function stopMadridClock() {
    if (madridClockTimer) {
      clearInterval(madridClockTimer);
      madridClockTimer = null;
    }
  }

  // ── Public Controller API ──────────────────────────────────────────────────
  function open({ view = "home", spaceId = null, spaceTab = null, pushUrl = false } = {}) {
    openState = true;
    activeView = view || "home";
    if (spaceId) activeSpaceId = spaceId;
    if (spaceTab) activeSpaceTab = spaceTab;
    voiceSnapshot = voiceManager?.getSnapshot?.() || voiceSnapshot;
    mobileDrawerOpen = false;
    rootEl.hidden = false;
    syncBodyFlag();
    syncSpaceChatListener();
    startMadridClock();
    if (isAuthorizedFn?.()) {
      if (!officeTaskUnsubs.length) ensureOfficeTaskListeners();
      if (!linearOverview && Date.now() - linearLastFetchMs > 30_000) {
        void refreshLinearData({ silent: true });
      }
      if (!mySessions.length) void refreshMySessions();
    }
    render();
    onOpenChange?.(true);
    if (pushUrl) {
      const routeMap = {
        home: "/",
        spaces: "/salas",
        tasks: "/tareas",
        github: "/github",
        linear: "/linear",
      };
      onRouteChange?.(routeMap[activeView] || "/");
    }
  }

  function close({ pushUrl = false } = {}) {
    if (!openState) return;
    openState = false;
    mobileDrawerOpen = false;
    detachScrollObserver();
    stopMadridClock();
    clearSpaceChatListener();
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyFlag();
    onOpenChange?.(false);
    if (pushUrl) {
      onRouteChange?.("/world");
    }
  }

  function setAuthenticatedUser(user) {
    const nextUid = user?.uid || null;
    if (nextUid === myUid) {
      if (myUid && isAuthorizedFn?.() && !officeTaskUnsubs.length) {
        ensureOfficeTaskListeners();
      }
      if (openState) scheduleSoftRefresh();
      return;
    }
    myUid = nextUid;
    clearOfficeTaskListeners();
    clearOpenMeetingsListener();
    clearSpaceChatListener();
    linearOverview = null;
    linearLastFetchMs = 0;
    mySessions = [];
    if (!myUid) {
      void finalizeActiveTimer({ silent: true });
      close({ pushUrl: false });
      return;
    }
    ensureOfficeTaskListeners();
    ensureOpenMeetingsListener();
    void refreshMySessions();
    if (openState) {
      syncSpaceChatListener();
      scheduleSoftRefresh();
    }
  }

  function handleVoiceSnapshot(snap) {
    const prevConnected = Boolean(voiceSnapshot?.connected);
    const prevRoomId = voiceSnapshot?.roomId || "";
    const prevMicError = voiceSnapshot?.micError || "";
    const prevScreenError = voiceSnapshot?.screenError || "";
    voiceSnapshot = snap || null;
    if (!openState) return;
    const nextConnected = Boolean(voiceSnapshot?.connected);
    const nextRoomId = voiceSnapshot?.roomId || "";
    const nextMicError = voiceSnapshot?.micError || "";
    const nextScreenError = voiceSnapshot?.screenError || "";
    const structuralTransition =
      prevConnected !== nextConnected ||
      prevRoomId !== nextRoomId ||
      prevMicError !== nextMicError ||
      prevScreenError !== nextScreenError;

    if (activeView === "spaces" && activeSpaceTab === "voice" && structuralTransition) {
      render();
      return;
    }
    patchVoiceUiSurgically();
  }

  function notifyExternalStateChange() {
    if (myUid && isAuthorizedFn?.() && !officeTaskUnsubs.length) {
      ensureOfficeTaskListeners();
    }
    if (!openState) return;
    scheduleSoftRefresh();
  }

  return {
    isOpen: () => openState,
    getView: () => activeView,
    open,
    close,
    setAuthenticatedUser,
    handleVoiceSnapshot,
    notifyExternalStateChange,
    finalizeActiveTimer,
  };
}
