// VAXUR HUB — Estación GitHub (Orbital Workspace & Tasks Hub)
// Real-data GitHub REST API dashboard for authorized Workers and Admins.
// Zero mock/fabricated issues, repos, PRs, or commits: reflects strictly what exists in GitHub.

import { CAMPUS_SECTION_BY_ID } from "./campus_config.js";
import { getAuthIdToken } from "./firebase_profile.js";

export const LINEAR_STATION_ID = "c-mvsrthgc-5fc49b";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

export function createLinearStationController({
  rootEl,
  isAuthorizedFn,
  getMyProfile,
  onEnterOffice,
  onRouteChange,
  onDataLoaded,
  onOpenChange,
  showToast,
}) {
  let openState = false;
  let activeTab = "issues"; // "issues" | "progress" | "repos"
  let searchQuery = "";
  let selectedRepo = "all";
  let loading = false;
  let busyIssueId = "";
  let overview = null;
  let lastFetchMs = 0;

  function syncBodyAttr() {
    if (openState) {
      document.body.dataset.linearOpen = "1";
    } else {
      delete document.body.dataset.linearOpen;
    }
  }

  async function authedFetch(url, options = {}) {
    const token = await getAuthIdToken();
    if (!token) {
      return { ok: false, status: 401, data: { ok: false, error: "Inicia sesión para consultar GitHub." } };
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

  async function refreshData({ silent = false } = {}) {
    if (!isAuthorizedFn?.()) {
      overview = null;
      onDataLoaded?.(null);
      return null;
    }
    if (loading) return overview;
    loading = true;
    if (openState && !silent) render();
    try {
      const div = encodeURIComponent(getMyProfile?.()?.division || "");
      const res = await authedFetch(`/api/integrations/github/station?division=${div}`);
      if (res.data && typeof res.data === "object") {
        overview = res.data;
        lastFetchMs = Date.now();
        onDataLoaded?.(overview);
      }
      if (!res.ok && !silent && res.data?.error) {
        showToast?.(res.data.error, 3400);
      }
      return overview;
    } catch {
      if (!silent) {
        showToast?.("No se pudo conectar con la Estación GitHub.", 3200);
      }
      return overview;
    } finally {
      loading = false;
      if (openState) render();
    }
  }

  async function toggleIssueState(repo, issueNumber, nextState, busyKey) {
    if (!repo || !issueNumber || busyIssueId) return;
    busyIssueId = busyKey;
    if (openState) render();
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
        await refreshData({ silent: true });
      } else {
        showToast?.(res.data?.error || "No se pudo actualizar el issue en GitHub.", 3200);
      }
    } finally {
      busyIssueId = "";
      if (openState) render();
    }
  }

  function getMyPendingIssuesForOffice(officeId) {
    if (!overview?.ok || !overview.configured || !Array.isArray(overview.openIssues)) {
      return [];
    }
    return overview.openIssues.filter((item) => item.officeId === officeId);
  }

  function renderIssueRow(item) {
    const isBusy = busyIssueId === item.id;
    const officeSec = item.officeId ? CAMPUS_SECTION_BY_ID[item.officeId] : null;
    const nextState = item.isPending ? "closed" : "open";
    const labelsHtml = (item.labels || [])
      .slice(0, 4)
      .map(
        (l) =>
          `<span class="vx-lin-label-dot"><i style="background:${escapeHtml(l.color || "#64748b")}"></i>${escapeHtml(l.name)}</span>`,
      )
      .join("");

    return `
      <div class="vx-lin-issue-row ${item.isPending ? "" : "is-completed"}">
        <div class="vx-lin-issue-main">
          <div class="vx-lin-issue-meta">
            <span class="vx-lin-key">${escapeHtml(item.repo)} ${escapeHtml(item.identifier)}</span>
            <span class="vx-lin-state-dot" style="background:${item.isPending ? "#059669" : "#71717a"}"></span>
            <span class="vx-lin-team">${escapeHtml(item.officeLabel || "General")}</span>
            ${item.assignees?.length ? `<span class="vx-lin-sep">·</span><span>@${escapeHtml(item.assignees.join(", @"))}</span>` : ""}
            ${item.updatedAt ? `<span class="vx-lin-sep">·</span><span>${escapeHtml(formatShortDate(item.updatedAt))}</span>` : ""}
          </div>
          <div class="vx-lin-issue-title">
            ${
              item.htmlUrl
                ? `<a href="${escapeHtml(item.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
                : `<span>${escapeHtml(item.title)}</span>`
            }
          </div>
          ${labelsHtml ? `<div class="vx-lin-labels">${labelsHtml}</div>` : ""}
        </div>
        <div class="vx-lin-issue-actions">
          <button
            type="button"
            class="vx-lin-btn"
            data-gh-toggle-state="${escapeHtml(nextState)}"
            data-gh-repo="${escapeHtml(item.repo)}"
            data-gh-num="${item.number}"
            data-gh-id="${escapeHtml(item.id)}"
            ${isBusy ? "disabled" : ""}
          >${isBusy ? "…" : item.isPending ? "Cerrar" : "Reabrir"}</button>
          ${
            item.isPending && officeSec
              ? `<button
                  type="button"
                  class="vx-lin-btn is-office"
                  data-lin-enter-office="${escapeHtml(officeSec.id)}"
                >Ir a ${escapeHtml(officeSec.shortName)} →</button>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function renderIssuesTab() {
    const allIssues = overview?.issues || [];
    const repos = overview?.repos || [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = allIssues.filter((i) => {
      if (selectedRepo !== "all" && i.repo !== selectedRepo) return false;
      if (!q) return true;
      return (
        i.identifier.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        i.repo.toLowerCase().includes(q) ||
        i.officeLabel.toLowerCase().includes(q) ||
        (i.assignees || []).some((a) => a.toLowerCase().includes(q))
      );
    });

    const openList = filtered.filter((i) => i.isPending);
    const closedList = filtered.filter((i) => !i.isPending);

    const toolbarHtml = `
      <div class="vx-lin-toolbar">
        <input
          type="search"
          id="vx-lin-search"
          class="vx-lin-input"
          placeholder="Buscar issue por título, #número, repositorio o sección..."
          value="${escapeHtml(searchQuery)}"
        />
        <select id="vx-lin-repo-filter" class="vx-lin-select" aria-label="Filtrar por repositorio">
          <option value="all" ${selectedRepo === "all" ? "selected" : ""}>Todos los repos (${repos.length})</option>
          ${repos
            .map(
              (r) =>
                `<option value="${escapeHtml(r.fullName)}" ${selectedRepo === r.fullName ? "selected" : ""}>${escapeHtml(r.fullName)}</option>`,
            )
            .join("")}
        </select>
      </div>
    `;

    if (!allIssues.length) {
      const quickReposHtml = repos.slice(0, 6).map((r) => {
        const officeSec = r.officeId ? CAMPUS_SECTION_BY_ID[r.officeId] : null;
        return `
          <div class="vx-lin-issue-row">
            <div class="vx-lin-issue-main">
              <div class="vx-lin-issue-meta">
                <span class="vx-lin-key">${escapeHtml(r.fullName)}</span>
                <span class="vx-lin-sep">·</span>
                <span>${r.private ? "Privado" : "Público"}</span>
                <span class="vx-lin-sep">·</span>
                <span>Rama ${escapeHtml(r.defaultBranch)}</span>
              </div>
              <div class="vx-lin-issue-title">
                <a href="${escapeHtml(r.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.description || "Repositorio activo en GitHub")}</a>
              </div>
            </div>
            <div class="vx-lin-issue-actions">
              ${
                officeSec
                  ? `<button type="button" class="vx-lin-btn is-office" data-lin-enter-office="${escapeHtml(officeSec.id)}">Ir a ${escapeHtml(officeSec.shortName)} →</button>`
                  : ""
              }
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="vx-lin-empty-card">
          <h3>Sin issues abiertos actualmente en GitHub</h3>
          <p>
            Tus repositorios están conectados, pero ahora mismo no hay issues registrados en ellos.
            Puedes entrar a tu oficina y sentarte en un PC de trabajo para editar código y publicar commits directamente en GitHub.
          </p>
        </div>
        ${
          quickReposHtml
            ? `<div class="vx-lin-block">
                <div class="vx-lin-block-head">
                  <h2>Tus repositorios conectados (${repos.length})</h2>
                  <span>Listos para abrir desde cualquier PC de trabajo</span>
                </div>
                <div class="vx-lin-list">${quickReposHtml}</div>
              </div>`
            : ""
        }
      `;
    }

    return `
      ${toolbarHtml}
      <div class="vx-lin-block">
        <div class="vx-lin-block-head">
          <h2>Issues abiertos (${openList.length})</h2>
          <span>Las oficinas correspondientes se desbloquean automáticamente para tus pupitres PC</span>
        </div>
        <div class="vx-lin-list">
          ${
            openList.length
              ? openList.map((item) => renderIssueRow(item)).join("")
              : `<div class="vx-lin-empty">No hay issues abiertos con este filtro.</div>`
          }
        </div>
      </div>
      ${
        closedList.length
          ? `<div class="vx-lin-block">
              <div class="vx-lin-block-head">
                <h2>Completados / Cerrados (${closedList.length})</h2>
              </div>
              <div class="vx-lin-list">
                ${closedList.slice(0, 15).map((item) => renderIssueRow(item)).join("")}
              </div>
            </div>`
          : ""
      }
    `;
  }

  function renderProgressTab() {
    const prog = overview?.progress || { total: 0, completed: 0, open: 0, completionPct: 0 };
    const repos = overview?.repos || [];
    const pulls = overview?.pulls || [];

    const reposProgressHtml = repos.length
      ? repos
          .slice(0, 8)
          .map((r) => {
            const totalRepo = r.openIssuesCount + r.closedIssuesCount;
            const officeSec = r.officeId ? CAMPUS_SECTION_BY_ID[r.officeId] : null;
            return `
              <div class="vx-lin-prog-card">
                <div class="vx-lin-prog-top">
                  <a href="${escapeHtml(r.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.fullName)}</a>
                  <span class="vx-lin-pct">${totalRepo > 0 ? `${r.completionPct}%` : "Sin issues"}</span>
                </div>
                <div class="vx-lin-prog-meta">
                  ${r.openIssuesCount} abiertos · ${r.closedIssuesCount} cerrados · ${escapeHtml(r.defaultBranch)}
                  ${officeSec ? ` · ${escapeHtml(officeSec.shortName)}` : ""}
                </div>
                <div class="vx-lin-bar"><div class="vx-lin-bar-fill" style="width:${r.completionPct}%"></div></div>
              </div>
            `;
          })
          .join("")
      : `<div class="vx-lin-empty">No se encontraron repositorios accesibles con este token.</div>`;

    const pullsHtml = pulls.length
      ? pulls
          .map(
            (p) => `
          <div class="vx-lin-prog-card">
            <div class="vx-lin-prog-top">
              <a href="${escapeHtml(p.htmlUrl)}" target="_blank" rel="noopener noreferrer">#${p.number} · ${escapeHtml(p.title)}</a>
              <span class="vx-lin-pct">${escapeHtml(p.headRef)}</span>
            </div>
            <div class="vx-lin-prog-meta">
              ${escapeHtml(p.repo)} · @${escapeHtml(p.author || "github")}${p.updatedAt ? ` · ${escapeHtml(formatShortDate(p.updatedAt))}` : ""}
            </div>
          </div>`,
          )
          .join("")
      : `<div class="vx-lin-empty">No hay Pull Requests abiertos actualmente en GitHub.</div>`;

    return `
      <div class="vx-lin-block">
        <div class="vx-lin-block-head">
          <h2>Progreso real en GitHub (${prog.completionPct}%)</h2>
          <span>Calculado exclusivamente sobre ${prog.total} issues reales (${prog.completed} cerrados, ${prog.open} abiertos)</span>
        </div>
        <div class="vx-lin-bar is-large"><div class="vx-lin-bar-fill" style="width:${prog.completionPct}%"></div></div>
        <div class="vx-lin-breakdown-grid">
          <div class="vx-lin-break-item"><span>Cerrados</span><strong>${prog.completed}</strong></div>
          <div class="vx-lin-break-item"><span>Abiertos</span><strong>${prog.open}</strong></div>
          <div class="vx-lin-break-item"><span>Pull Requests</span><strong>${pulls.length}</strong></div>
          <div class="vx-lin-break-item"><span>Repositorios</span><strong>${repos.length}</strong></div>
        </div>
      </div>

      <div class="vx-lin-split-grid">
        <div class="vx-lin-block">
          <div class="vx-lin-block-head"><h2>Avance por repositorio</h2></div>
          <div class="vx-lin-prog-list">${reposProgressHtml}</div>
        </div>
        <div class="vx-lin-block">
          <div class="vx-lin-block-head"><h2>Pull Requests abiertos (${pulls.length})</h2></div>
          <div class="vx-lin-prog-list">${pullsHtml}</div>
        </div>
      </div>
    `;
  }

  function renderReposTab() {
    const repos = overview?.repos || [];
    const commits = overview?.commits || [];

    const reposHtml = repos.length
      ? repos
          .map((r) => {
            const officeSec = r.officeId ? CAMPUS_SECTION_BY_ID[r.officeId] : null;
            return `
              <div class="vx-lin-issue-row">
                <div class="vx-lin-issue-main">
                  <div class="vx-lin-issue-meta">
                    <span class="vx-lin-key">${escapeHtml(r.fullName)}</span>
                    <span class="vx-lin-sep">·</span>
                    <span>${r.private ? "Privado" : "Público"}</span>
                    <span class="vx-lin-sep">·</span>
                    <span>${escapeHtml(r.defaultBranch)}</span>
                    ${r.updatedAt ? `<span class="vx-lin-sep">·</span><span>Act. ${escapeHtml(formatShortDate(r.updatedAt))}</span>` : ""}
                  </div>
                  <div class="vx-lin-issue-title">
                    <a href="${escapeHtml(r.htmlUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.description || r.fullName)}</a>
                  </div>
                </div>
                <div class="vx-lin-issue-actions">
                  ${
                    officeSec
                      ? `<button type="button" class="vx-lin-btn is-office" data-lin-enter-office="${escapeHtml(officeSec.id)}">PC ${escapeHtml(officeSec.shortName)} →</button>`
                      : ""
                  }
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="vx-lin-empty">No hay repositorios accesibles.</div>`;

    const commitsHtml = commits.length
      ? commits
          .map(
            (c) => `
          <a class="vx-pc-mini-row" href="${escapeHtml(c.htmlUrl)}" target="_blank" rel="noopener noreferrer">
            <code>${escapeHtml(c.shortSha)}</code>
            <span><strong>${escapeHtml(c.repo.split("/")[1] || c.repo)}</strong> · ${escapeHtml(c.message)}</span>
            <em>${escapeHtml(c.author || "")}${c.date ? ` · ${escapeHtml(formatShortDate(c.date))}` : ""}</em>
          </a>`,
          )
          .join("")
      : `<div class="vx-lin-empty">No hay commits recientes en los repositorios inspeccionados.</div>`;

    return `
      <div class="vx-lin-split-grid">
        <div class="vx-lin-block">
          <div class="vx-lin-block-head"><h2>Repositorios reales (${repos.length})</h2></div>
          <div class="vx-lin-list">${reposHtml}</div>
        </div>
        <div class="vx-lin-block">
          <div class="vx-lin-block-head"><h2>Últimos commits (${commits.length})</h2></div>
          <div class="vx-pc-mini-list">${commitsHtml}</div>
        </div>
      </div>
    `;
  }

  function render() {
    if (!openState || !rootEl) return;

    if (!isAuthorizedFn?.()) {
      rootEl.innerHTML = `
        <div class="vx-lin-shell">
          <header class="vx-lin-topbar">
            <button type="button" class="vx-lin-back" data-lin-action="close">← Volver al Campus</button>
            <div class="vx-lin-brand">ESTACIÓN GITHUB · VAXUR HUB</div>
          </header>
          <main class="vx-lin-main">
            <div class="vx-lin-empty-card">
              <h3>Acceso restringido a Workers y Administradores</h3>
              <p>Tu cuenta tiene rol de visitante. Solicita a Dirección el rol <strong>WORKER</strong> para acceder a la Estación GitHub y a los edificios de trabajo.</p>
              <button type="button" class="vx-lin-btn is-primary" data-lin-action="close">Volver al Campus</button>
            </div>
          </main>
        </div>
      `;
      return;
    }

    const viewerLabel = overview?.viewer?.login ? `@${overview.viewer.login}` : "";
    const prog = overview?.progress || { open: 0, completed: 0, total: 0, completionPct: 0 };
    const reposCount = overview?.repos?.length || 0;
    const unlockedLabels = (overview?.pendingOffices || [])
      .map((id) => CAMPUS_SECTION_BY_ID[id]?.shortName || id)
      .join(" · ");

    let bodyHtml = "";
    if (loading && !overview) {
      bodyHtml = `<div class="vx-lin-empty-card"><h3>Conectando con GitHub…</h3><p>Consultando tus repositorios, issues, Pull Requests y commits reales.</p></div>`;
    } else if (overview && !overview.configured) {
      bodyHtml = `
        <div class="vx-lin-empty-card">
          <h3>Estación GitHub pendiente de token en el servidor</h3>
          <p>${escapeHtml(overview.error || "Añade GITHUB_TOKEN en Settings → Secrets para sincronizar tus repositorios, issues y commits reales de GitHub.")}</p>
        </div>
      `;
    } else if (overview && !overview.ok) {
      bodyHtml = `
        <div class="vx-lin-empty-card">
          <h3>No se pudo sincronizar con GitHub</h3>
          <p>${escapeHtml(overview.error || "Revisa GITHUB_TOKEN en el servidor.")}</p>
          <button type="button" class="vx-lin-btn is-primary" data-lin-action="refresh">Reintentar</button>
        </div>
      `;
    } else if (overview?.ok) {
      bodyHtml =
        activeTab === "progress"
          ? renderProgressTab()
          : activeTab === "repos"
            ? renderReposTab()
            : renderIssuesTab();
    }

    rootEl.innerHTML = `
      <div class="vx-lin-shell">
        <header class="vx-lin-topbar">
          <div class="vx-lin-topbar-left">
            <button type="button" class="vx-lin-back" data-lin-action="close">← Campus</button>
            <div class="vx-lin-brand">
              <strong>ESTACIÓN GITHUB</strong>
              ${viewerLabel ? `<span>${escapeHtml(viewerLabel)}</span>` : ""}
            </div>
          </div>
          <nav class="vx-lin-tabs" aria-label="Vistas de Estación GitHub">
            <button type="button" class="vx-lin-tab ${activeTab === "issues" ? "is-active" : ""}" data-lin-tab="issues">Tareas GitHub</button>
            <button type="button" class="vx-lin-tab ${activeTab === "progress" ? "is-active" : ""}" data-lin-tab="progress">Progreso</button>
            <button type="button" class="vx-lin-tab ${activeTab === "repos" ? "is-active" : ""}" data-lin-tab="repos">Repos & Commits</button>
          </nav>
          <button type="button" class="vx-lin-btn" data-lin-action="refresh" ${loading ? "disabled" : ""}>
            ${loading ? "Sincronizando…" : "Actualizar"}
          </button>
        </header>

        <main class="vx-lin-main">
          ${
            overview?.ok && overview.configured
              ? `<div class="vx-lin-kpi-grid">
                  <div class="vx-lin-kpi">
                    <span>Issues abiertos</span>
                    <strong>${prog.open}</strong>
                  </div>
                  <div class="vx-lin-kpi">
                    <span>Issues cerrados</span>
                    <strong>${prog.completed} / ${prog.total}</strong>
                  </div>
                  <div class="vx-lin-kpi">
                    <span>Progreso GitHub</span>
                    <strong class="is-emerald">${prog.completionPct}%</strong>
                  </div>
                  <div class="vx-lin-kpi">
                    <span>${unlockedLabels ? "Pupitres con tarea" : "Repositorios reales"}</span>
                    <strong class="${unlockedLabels ? "is-small" : ""}">${escapeHtml(unlockedLabels || String(reposCount))}</strong>
                  </div>
                </div>`
              : ""
          }
          ${bodyHtml}
        </main>
      </div>
    `;
  }

  function open({ pushUrl = true } = {}) {
    if (!rootEl) return;
    openState = true;
    rootEl.hidden = false;
    syncBodyAttr();
    onOpenChange?.(true);
    if (pushUrl) {
      onRouteChange?.("/github");
    }
    render();
    if (Date.now() - lastFetchMs > 20_000 || !overview) {
      void refreshData();
    }
  }

  function close({ pushUrl = true } = {}) {
    if (!openState) return;
    openState = false;
    rootEl.hidden = true;
    rootEl.innerHTML = "";
    syncBodyAttr();
    onOpenChange?.(false);
    if (pushUrl) {
      onRouteChange?.("/");
    }
  }

  const stopKeys = (e) => {
    if (!openState) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close({ pushUrl: true });
      return;
    }
    e.stopPropagation();
  };

  rootEl?.addEventListener("keydown", stopKeys);
  rootEl?.addEventListener("keyup", stopKeys);

  rootEl?.addEventListener("input", (e) => {
    if (!openState) return;
    if (e.target.id === "vx-lin-search") {
      searchQuery = e.target.value || "";
      render();
      const inp = rootEl.querySelector("#vx-lin-search");
      if (inp) {
        inp.focus();
        try {
          inp.setSelectionRange(searchQuery.length, searchQuery.length);
        } catch {
          // ignore
        }
      }
    }
  });

  rootEl?.addEventListener("change", (e) => {
    if (!openState) return;
    if (e.target.id === "vx-lin-repo-filter") {
      selectedRepo = e.target.value || "all";
      render();
    }
  });

  rootEl?.addEventListener("click", (e) => {
    if (!openState) return;
    const tabBtn = e.target.closest("[data-lin-tab]");
    if (tabBtn) {
      activeTab = tabBtn.dataset.linTab || "issues";
      render();
      return;
    }
    const toggleBtn = e.target.closest("[data-gh-toggle-state]");
    if (toggleBtn) {
      void toggleIssueState(
        toggleBtn.dataset.ghRepo,
        Number(toggleBtn.dataset.ghNum || 0),
        toggleBtn.dataset.ghToggleState,
        toggleBtn.dataset.ghId || "",
      );
      return;
    }
    const officeBtn = e.target.closest("[data-lin-enter-office]");
    if (officeBtn) {
      const officeId = officeBtn.dataset.linEnterOffice;
      close({ pushUrl: false });
      if (officeId) onEnterOffice?.(officeId);
      return;
    }
    const actBtn = e.target.closest("[data-lin-action]");
    if (!actBtn) return;
    const act = actBtn.dataset.linAction;
    if (act === "close") {
      close({ pushUrl: true });
    } else if (act === "refresh") {
      void refreshData();
    }
  });

  return {
    isOpen: () => openState,
    open,
    close,
    refreshData,
    getOverview: () => overview,
    getMyPendingIssuesForOffice,
    hasPendingTaskForOffice: (officeId) => getMyPendingIssuesForOffice(officeId).length > 0,
    hasAnyOpenIssues: () => Boolean(overview?.ok && overview.configured && overview.openIssues?.length > 0),
    clearCache: () => {
      overview = null;
      lastFetchMs = 0;
      onDataLoaded?.(null);
    },
  };
}
