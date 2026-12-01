// VAXUR HQ — Full-Page Corporate Admin Panel Web View (/admin, /admin/users, /admin/campus)
// Non-game platform environment for administrators to:
//   - Users: Inspect all registered users, online/offline status, last location, and manage roles (ADMIN / USER)
//   - Campus: Inspect each section interior layout, configure exact desk count ("pupitres"),
//     and assign work areas per desk (unassigned desks display as "En obras").

import {
  CAMPUS_SECTIONS,
  CAMPUS_SECTION_BY_ID,
  MAX_DESKS_PER_SECTION,
  MIN_DESKS_PER_SECTION,
  getAllCampusConfigs,
  saveCampusSectionConfig,
  subscribeCampusConfig,
} from "./campus_config.js";
import { OFFICE_LABELS } from "./firebase_profile.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRelativeTime(ms) {
  const ts = Number(ms) || 0;
  if (!ts) return "Sin registro";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Hace instantes";
  if (diffSec < 3600) return `Hace ${Math.floor(diffSec / 60)} min`;
  if (diffSec < 86400) return `Hace ${Math.floor(diffSec / 3600)} h`;
  return `Hace ${Math.floor(diffSec / 86400)} d`;
}

function formatDivisionLabel(div) {
  const s = String(div || "").trim();
  if (!s || s === "Explorer") return "HQ";
  return s.toUpperCase();
}

export function createAdminPanelController({
  rootEl,
  isAdminFn,
  getMyUid,
  getUsersDirectory,
  getUserRolesMap,
  onSetUserRole,
  onCampusConfigChanged,
  onOpenSectionIn3D,
  onNavigateRoute,
  onExitAdmin,
  showToast,
} = {}) {
  if (!rootEl) {
    return {
      isOpen: () => false,
      open: () => {},
      close: () => {},
      refresh: () => {},
      dispose: () => {},
    };
  }

  let openState = false;
  let activeTab = "users"; // "users" | "campus"
  let userSearch = "";
  let selectedSectionId = CAMPUS_SECTIONS[0].id;
  let selectedDeskIdx = 0;
  let savingSection = false;
  let roleBusyUid = "";

  let allConfigs = getAllCampusConfigs();
  // Editable draft for the currently selected section
  let draftDeskCount = allConfigs[selectedSectionId]?.deskCount || 6;
  let draftDesks = (allConfigs[selectedSectionId]?.desks || []).map((d) => ({ ...d }));
  let draftDirty = false;

  function loadDraftFromStore(sectionId) {
    const cfg = allConfigs[sectionId];
    if (!cfg) return;
    draftDeskCount = cfg.deskCount;
    draftDesks = cfg.desks.map((d) => ({ ...d }));
    selectedDeskIdx = Math.min(selectedDeskIdx, Math.max(0, draftDeskCount - 1));
    draftDirty = false;
  }

  const unsubConfig = subscribeCampusConfig((nextAll, changedOfficeId) => {
    allConfigs = nextAll;
    if (!draftDirty || (changedOfficeId && changedOfficeId !== selectedSectionId)) {
      loadDraftFromStore(selectedSectionId);
    }
    if (openState && activeTab === "campus") {
      render();
    }
  });

  function syncBodyAttr() {
    if (openState) {
      document.body.dataset.adminOpen = "1";
    } else {
      delete document.body.dataset.adminOpen;
    }
  }

  function open({ tab = "users", sectionSlug = null, pushUrl = true } = {}) {
    activeTab = tab === "campus" ? "campus" : "users";
    if (sectionSlug) {
      const found = CAMPUS_SECTIONS.find((s) => s.slug === sectionSlug || s.id === sectionSlug);
      if (found) {
        selectedSectionId = found.id;
        loadDraftFromStore(selectedSectionId);
      }
    } else if (!draftDirty) {
      loadDraftFromStore(selectedSectionId);
    }
    openState = true;
    rootEl.hidden = false;
    syncBodyAttr();
    if (pushUrl) {
      const sec = CAMPUS_SECTION_BY_ID[selectedSectionId];
      const path =
        activeTab === "campus"
          ? `/admin/campus/${sec?.slug || "studio"}`
          : "/admin/users";
      onNavigateRoute?.(path);
    }
    render();
  }

  function close({ pushUrl = true } = {}) {
    if (!openState) return;
    openState = false;
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyAttr();
    onExitAdmin?.({ pushUrl });
  }

  function renderUsersTab() {
    const users = getUsersDirectory?.() || [];
    const rolesMap = getUserRolesMap?.() || new Map();
    const myUid = getMyUid?.() || "";
    const q = userSearch.trim().toLowerCase();

    const enriched = users.map((u) => {
      const role = u.isSuperAdmin
        ? "admin"
        : rolesMap.get(u.uid) === "admin" || u.role === "admin"
          ? "admin"
          : "user";
      return { ...u, role };
    });

    const onlineCount = enriched.filter((u) => u.online).length;
    const offlineCount = enriched.length - onlineCount;
    const adminCount = enriched.filter((u) => u.role === "admin").length;

    const filtered = enriched.filter((u) => {
      if (!q) return true;
      return (
        (u.handle || "").toLowerCase().includes(q) ||
        (u.division || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q) ||
        (u.lastTaskTitle || u.activeTaskTitle || "").toLowerCase().includes(q)
      );
    });

    const rowsHtml =
      filtered.length > 0
        ? filtered
            .map((u) => {
              const roomId = u.currentRoomId || u.lastRoomId || "";
              const locLabel = roomId
                ? OFFICE_LABELS[roomId] || roomId
                : "Campus exterior";
              const taskLabel = u.activeTaskTitle || u.lastTaskTitle || "";
              const isSelf = u.uid === myUid;
              const isRoleBusy = roleBusyUid === u.uid;
              const nextRole = u.role === "admin" ? "user" : "admin";

              return `
                <div class="vx-adm-user-card">
                  <div class="vx-adm-user-main">
                    <span class="vx-adm-avatar" style="--avatar-col:${escapeHtml(u.topColor || "#10b981")}">
                      ${escapeHtml((u.handle || "V").slice(0, 1).toUpperCase())}
                      <span class="vx-adm-dot ${u.online ? "is-online" : "is-offline"}" title="${u.online ? "En línea" : "Desconectado"}"></span>
                    </span>
                    <div class="vx-adm-user-info">
                      <div class="vx-adm-user-name-row">
                        <strong>${escapeHtml(u.handle || "Miembro VAXUR")}</strong>
                        <span class="vx-adm-badge ${u.role === "admin" ? "is-admin" : ""}">${u.role === "admin" ? "ADMIN" : "USER"}</span>
                        <span class="vx-adm-badge is-div">${escapeHtml(formatDivisionLabel(u.division))}</span>
                        ${isSelf ? `<span class="vx-adm-badge is-self">Tú</span>` : ""}
                      </div>
                      <div class="vx-adm-user-meta">
                        <span>${u.online ? "En línea" : "Offline (fantasma en mapa)"}</span>
                        <span>·</span>
                        <span>${escapeHtml(locLabel)}</span>
                        <span>·</span>
                        <span>${escapeHtml(formatRelativeTime(u.lastSeenMs))}</span>
                      </div>
                      ${
                        taskLabel
                          ? `<div class="vx-adm-user-task">Trabajando en: <strong>${escapeHtml(taskLabel)}</strong></div>`
                          : ""
                      }
                    </div>
                  </div>
                  <div class="vx-adm-user-actions">
                    ${
                      isSelf
                        ? `<span class="vx-adm-locked-note">Cuenta actual</span>`
                        : `<button
                            type="button"
                            class="vx-adm-btn"
                            data-adm-action="toggle-role"
                            data-uid="${escapeHtml(u.uid)}"
                            data-next-role="${nextRole}"
                            ${isRoleBusy ? "disabled" : ""}
                          >${isRoleBusy ? "Actualizando…" : u.role === "admin" ? "Pasar a User" : "Hacer Admin"}</button>`
                    }
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="vx-adm-empty">No se encontraron usuarios con ese criterio.</div>`;

    return `
      <div class="vx-adm-section">
        <div class="vx-adm-head-row">
          <div>
            <h1 class="vx-adm-h1">Users</h1>
            <p class="vx-adm-sub">Directorio completo de cuentas registradas en VAXUR HQ, roles y presencia en el campus.</p>
          </div>
        </div>

        <div class="vx-adm-kpi-grid">
          <div class="vx-adm-kpi">
            <span>Usuarios totales</span>
            <strong>${enriched.length}</strong>
          </div>
          <div class="vx-adm-kpi">
            <span>En línea ahora</span>
            <strong class="is-emerald">${onlineCount}</strong>
          </div>
          <div class="vx-adm-kpi">
            <span>Offline en mapa</span>
            <strong>${offlineCount}</strong>
          </div>
          <div class="vx-adm-kpi">
            <span>Administradores</span>
            <strong>${adminCount}</strong>
          </div>
        </div>

        <div class="vx-adm-toolbar">
          <input
            type="search"
            id="vx-adm-user-search"
            class="vx-adm-input"
            placeholder="Buscar por nombre, división, rol o tarea..."
            value="${escapeHtml(userSearch)}"
          />
        </div>

        <div class="vx-adm-user-list">${rowsHtml}</div>
      </div>
    `;
  }

  function renderCampusTab() {
    const sec = CAMPUS_SECTION_BY_ID[selectedSectionId] || CAMPUS_SECTIONS[0];
    const activeDesks = draftDesks.slice(0, draftDeskCount);
    const assignedCount = activeDesks.filter((d) => !d.isUnderConstruction).length;
    const obrasCount = activeDesks.length - assignedCount;
    const currentDesk = activeDesks[selectedDeskIdx] || activeDesks[0];

    const sectionPills = CAMPUS_SECTIONS.map(
      (s) => `
      <button
        type="button"
        class="vx-adm-sec-pill ${s.id === selectedSectionId ? "is-active" : ""}"
        data-adm-section="${escapeHtml(s.id)}"
      >
        <strong>${escapeHtml(s.name)}</strong>
        <span>${escapeHtml(s.route)} · ${allConfigs[s.id]?.deskCount || 6} pupitres</span>
      </button>`,
    ).join("");

    const floorPlanHtml = activeDesks
      .map((d, idx) => {
        const isSel = idx === selectedDeskIdx;
        const isObras = !d.title || d.title.trim().length === 0;
        return `
          <button
            type="button"
            class="vx-adm-desk-tile ${isSel ? "is-selected" : ""} ${isObras ? "is-obras" : "is-assigned"}"
            data-adm-desk-idx="${idx}"
          >
            <div class="vx-adm-desk-tile-top">
              <span class="vx-adm-desk-num">Puesto ${String(idx + 1).padStart(2, "0")}</span>
              <span class="vx-adm-desk-status ${isObras ? "is-obras" : "is-ok"}">
                ${isObras ? "En obras" : "Asignado"}
              </span>
            </div>
            <div class="vx-adm-desk-tile-title">
              ${escapeHtml(isObras ? "Sin asignar · En obras" : d.title)}
            </div>
            <div class="vx-adm-desk-tile-sub">
              ${escapeHtml(isObras ? "Pulsa para asignar un apartado de trabajo" : d.area || d.routePath || "Espacio activo")}
            </div>
          </button>
        `;
      })
      .join("");

    return `
      <div class="vx-adm-section">
        <div class="vx-adm-head-row">
          <div>
            <h1 class="vx-adm-h1">Campus · Estructura e Interiores</h1>
            <p class="vx-adm-sub">Define cuántos pupitres tiene cada edificio y qué apartado de trabajo representa cada puesto. Los puestos vacíos se muestran como <strong>En obras</strong>.</p>
          </div>
          <button type="button" class="vx-adm-btn is-secondary" data-adm-action="open-3d-room">
            Entrar al interior 3D (${escapeHtml(sec.shortName)}) ↗
          </button>
        </div>

        <div class="vx-adm-sec-grid">${sectionPills}</div>

        <div class="vx-adm-campus-card">
          <div class="vx-adm-campus-bar">
            <div>
              <div class="vx-adm-kicker">${escapeHtml(sec.route)} · INTERIOR CONFIGURABLE</div>
              <h2 class="vx-adm-h2">${escapeHtml(sec.name)}</h2>
              <p class="vx-adm-sub">${escapeHtml(sec.subtitle)}</p>
            </div>
            <div class="vx-adm-stepper-wrap">
              <span class="vx-adm-label">Número de pupitres</span>
              <div class="vx-adm-stepper">
                <button type="button" class="vx-adm-step-btn" data-adm-action="desk-dec" ${draftDeskCount <= MIN_DESKS_PER_SECTION ? "disabled" : ""}>−</button>
                <strong class="vx-adm-step-val">${draftDeskCount}</strong>
                <button type="button" class="vx-adm-step-btn" data-adm-action="desk-inc" ${draftDeskCount >= MAX_DESKS_PER_SECTION ? "disabled" : ""}>+</button>
              </div>
              <span class="vx-adm-step-hint">${assignedCount} asignados · ${obrasCount} en obras</span>
            </div>
          </div>

          <div class="vx-adm-campus-split">
            <div class="vx-adm-floorplan">
              <div class="vx-adm-floorplan-head">
                <span>Distribución interior · ${escapeHtml(sec.name)}</span>
                <span class="vx-adm-legend">
                  <i class="is-ok"></i>Asignado
                  <i class="is-obras"></i>En obras
                </span>
              </div>
              <div class="vx-adm-desk-grid">${floorPlanHtml}</div>
            </div>

            <div class="vx-adm-desk-editor">
              <div class="vx-adm-kicker">EDITANDO PUESTO ${String(selectedDeskIdx + 1).padStart(2, "0")} DE ${draftDeskCount}</div>
              <h3 class="vx-adm-h3">
                ${currentDesk?.title ? escapeHtml(currentDesk.title) : "Puesto en obras"}
              </h3>
              <p class="vx-adm-sub">
                Quien se siente en este pupitre dentro de ${escapeHtml(sec.name)} aparecerá trabajando en el apartado configurado aquí.
              </p>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Apartado de trabajo asignado</span>
                <input
                  type="text"
                  id="vx-adm-desk-title"
                  class="vx-adm-input"
                  maxlength="48"
                  placeholder="Déjalo vacío para mostrar 'En obras'"
                  value="${escapeHtml(currentDesk?.title || "")}"
                />
              </label>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Subtítulo / Departamento <span class="vx-adm-opt">(opcional)</span></span>
                <input
                  type="text"
                  id="vx-adm-desk-area"
                  class="vx-adm-input"
                  maxlength="48"
                  placeholder="Ej. Frontend Web · Sprint Q2"
                  value="${escapeHtml(currentDesk?.area || "")}"
                />
              </label>

              <label class="vx-adm-field">
                <span class="vx-adm-label">Ruta web o sección vinculada <span class="vx-adm-opt">(opcional)</span></span>
                <input
                  type="text"
                  id="vx-adm-desk-route"
                  class="vx-adm-input"
                  maxlength="120"
                  placeholder="Ej. ${escapeHtml(sec.route)}/modulo"
                  value="${escapeHtml(currentDesk?.routePath || "")}"
                />
              </label>

              <div class="vx-adm-editor-actions">
                <button type="button" class="vx-adm-btn" data-adm-action="mark-obras">
                  Dejar "En obras"
                </button>
                <button type="button" class="vx-adm-btn is-primary" data-adm-action="save-section" ${savingSection ? "disabled" : ""}>
                  ${savingSection ? "Guardando…" : "Guardar sección"}
                </button>
              </div>
              ${draftDirty ? `<div class="vx-adm-dirty-note">Tienes cambios sin guardar en ${escapeHtml(sec.name)}.</div>` : ""}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    if (!openState) return;
    const allowed = Boolean(isAdminFn?.());

    if (!allowed) {
      rootEl.innerHTML = `
        <div class="vx-adm-shell">
          <header class="vx-adm-topbar">
            <button type="button" class="vx-adm-back-btn" data-adm-action="exit">← Volver al Campus</button>
            <div class="vx-adm-brand">VAXUR HQ · Administración</div>
          </header>
          <main class="vx-adm-main">
            <div class="vx-adm-restricted">
              <div class="vx-adm-kicker">ACCESO RESTRINGIDO</div>
              <h1 class="vx-adm-h1">Panel exclusivo para Administradores</h1>
              <p class="vx-adm-sub">Tu cuenta tiene rol <strong>USER</strong>. Puedes acceder a todos los espacios del campus, interactuar y usar el chat, pero la gestión de Users y Campus está reservada a administradores.</p>
              <button type="button" class="vx-adm-btn is-primary" data-adm-action="exit">Volver al Campus 3D</button>
            </div>
          </main>
        </div>
      `;
      return;
    }

    rootEl.innerHTML = `
      <div class="vx-adm-shell">
        <header class="vx-adm-topbar">
          <div class="vx-adm-topbar-left">
            <button type="button" class="vx-adm-back-btn" data-adm-action="exit">← Atrás al Campus</button>
            <div class="vx-adm-brand">
              <img src="/favicon.svg?v=vaxur2" alt="VAXUR" class="vx-adm-logo" />
              <span>VAXUR HQ</span>
              <span class="vx-adm-role-pill">ADMIN</span>
            </div>
          </div>
          <nav class="vx-adm-nav" aria-label="Secciones de administración">
            <button type="button" class="vx-adm-nav-btn ${activeTab === "users" ? "is-active" : ""}" data-adm-tab="users">Users</button>
            <button type="button" class="vx-adm-nav-btn ${activeTab === "campus" ? "is-active" : ""}" data-adm-tab="campus">Campus</button>
          </nav>
        </header>
        <main class="vx-adm-main">
          ${activeTab === "users" ? renderUsersTab() : renderCampusTab()}
        </main>
      </div>
    `;
  }

  // Stop keys inside admin view from moving avatar in 3D canvas
  const stopAdminKeys = (e) => {
    if (!openState) return;
    if (e.key !== "Escape") {
      e.stopPropagation();
    }
  };
  rootEl.addEventListener("keydown", stopAdminKeys);
  rootEl.addEventListener("keyup", stopAdminKeys);

  rootEl.addEventListener("input", (e) => {
    if (!openState) return;
    const t = e.target;
    if (t.id === "vx-adm-user-search") {
      userSearch = t.value || "";
      render();
      const el = rootEl.querySelector("#vx-adm-user-search");
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(userSearch.length, userSearch.length);
        } catch {
          // ignore
        }
      }
      return;
    }
    const desk = draftDesks[selectedDeskIdx];
    if (!desk) return;
    if (t.id === "vx-adm-desk-title") {
      desk.title = t.value.slice(0, 48);
      desk.isUnderConstruction = desk.title.trim().length === 0;
      draftDirty = true;
      // Update tile preview in-place without losing input focus
      const tile = rootEl.querySelector(`[data-adm-desk-idx="${selectedDeskIdx}"]`);
      if (tile) {
        tile.classList.toggle("is-obras", desk.isUnderConstruction);
        tile.classList.toggle("is-assigned", !desk.isUnderConstruction);
        const st = tile.querySelector(".vx-adm-desk-status");
        if (st) {
          st.textContent = desk.isUnderConstruction ? "En obras" : "Asignado";
          st.classList.toggle("is-obras", desk.isUnderConstruction);
          st.classList.toggle("is-ok", !desk.isUnderConstruction);
        }
        const tt = tile.querySelector(".vx-adm-desk-tile-title");
        if (tt) tt.textContent = desk.isUnderConstruction ? "Sin asignar · En obras" : desk.title;
      }
      return;
    }
    if (t.id === "vx-adm-desk-area") {
      desk.area = t.value.slice(0, 48);
      draftDirty = true;
      return;
    }
    if (t.id === "vx-adm-desk-route") {
      desk.routePath = t.value.slice(0, 120);
      draftDirty = true;
    }
  });

  rootEl.addEventListener("click", async (e) => {
    if (!openState) return;
    const tabBtn = e.target.closest("[data-adm-tab]");
    if (tabBtn) {
      const nextTab = tabBtn.dataset.admTab === "campus" ? "campus" : "users";
      if (nextTab !== activeTab) {
        activeTab = nextTab;
        const sec = CAMPUS_SECTION_BY_ID[selectedSectionId];
        onNavigateRoute?.(
          activeTab === "campus" ? `/admin/campus/${sec?.slug || "studio"}` : "/admin/users",
        );
        render();
      }
      return;
    }

    const secBtn = e.target.closest("[data-adm-section]");
    if (secBtn) {
      const nextId = secBtn.dataset.admSection;
      if (nextId && CAMPUS_SECTION_BY_ID[nextId]) {
        selectedSectionId = nextId;
        selectedDeskIdx = 0;
        loadDraftFromStore(selectedSectionId);
        onNavigateRoute?.(`/admin/campus/${CAMPUS_SECTION_BY_ID[nextId].slug}`);
        render();
      }
      return;
    }

    const deskTile = e.target.closest("[data-adm-desk-idx]");
    if (deskTile) {
      const idx = Number(deskTile.dataset.admDeskIdx);
      if (Number.isInteger(idx) && idx >= 0 && idx < draftDeskCount) {
        selectedDeskIdx = idx;
        render();
      }
      return;
    }

    const actBtn = e.target.closest("[data-adm-action]");
    if (!actBtn) return;
    const act = actBtn.dataset.admAction;

    if (act === "exit") {
      close({ pushUrl: true });
      return;
    }

    if (act === "desk-dec") {
      if (draftDeskCount > MIN_DESKS_PER_SECTION) {
        draftDeskCount -= 1;
        selectedDeskIdx = Math.min(selectedDeskIdx, draftDeskCount - 1);
        draftDirty = true;
        render();
      }
      return;
    }

    if (act === "desk-inc") {
      if (draftDeskCount < MAX_DESKS_PER_SECTION) {
        draftDeskCount += 1;
        draftDirty = true;
        render();
      }
      return;
    }

    if (act === "mark-obras") {
      const desk = draftDesks[selectedDeskIdx];
      if (desk) {
        desk.title = "";
        desk.area = "";
        desk.routePath = "";
        desk.isUnderConstruction = true;
        draftDirty = true;
        render();
      }
      return;
    }

    if (act === "save-section") {
      if (savingSection) return;
      savingSection = true;
      render();
      const res = await saveCampusSectionConfig(selectedSectionId, {
        deskCount: draftDeskCount,
        desks: draftDesks,
      });
      savingSection = false;
      draftDirty = false;
      if (res?.ok) {
        onCampusConfigChanged?.(selectedSectionId, res.config);
        showToast?.(
          res.syncedCloud
            ? `Guardado ${CAMPUS_SECTION_BY_ID[selectedSectionId]?.name}: ${draftDeskCount} pupitres sincronizados`
            : `Guardado ${CAMPUS_SECTION_BY_ID[selectedSectionId]?.name} (${draftDeskCount} pupitres)`,
          3200,
        );
      } else {
        showToast?.(res?.error || "No se pudo guardar la configuración.", 3200);
      }
      render();
      return;
    }

    if (act === "open-3d-room") {
      const targetId = selectedSectionId;
      close({ pushUrl: false });
      onOpenSectionIn3D?.(targetId);
      return;
    }

    if (act === "toggle-role") {
      const targetUid = actBtn.dataset.uid;
      const nextRole = actBtn.dataset.nextRole === "admin" ? "admin" : "user";
      if (!targetUid || roleBusyUid) return;
      roleBusyUid = targetUid;
      render();
      try {
        const res = await onSetUserRole?.(targetUid, nextRole);
        if (res?.ok) {
          showToast?.(`Rol actualizado a ${nextRole.toUpperCase()}`, 2600);
        } else {
          showToast?.(res?.error || "No se pudo cambiar el rol.", 2800);
        }
      } finally {
        roleBusyUid = "";
        render();
      }
    }
  });

  return {
    isOpen: () => openState,
    open,
    close,
    refresh: () => {
      if (openState) render();
    },
    dispose: () => {
      unsubConfig?.();
      rootEl.removeEventListener("keydown", stopAdminKeys);
      rootEl.removeEventListener("keyup", stopAdminKeys);
    },
  };
}
