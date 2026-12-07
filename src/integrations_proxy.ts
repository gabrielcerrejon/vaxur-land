// Secure server-side proxy for Linear GraphQL API and GitHub REST API.
// Keeps LINEAR_API_KEY and GITHUB_TOKEN strictly on the server (never exposed to browser).
// Zero fabricated data: every returned record comes strictly from real Linear / GitHub APIs.

import type { AppEnv } from "./env_types";

export type OfficeId =
  | "c-vaxur-studio"
  | "c-vaxur-ai"
  | "c-vaxur-innova"
  | "c-vaxur-numbers";

export interface NormalizedExternalTask {
  id: string;
  source: "github" | "linear";
  externalKey: string;
  title: string;
  status: "todo" | "in_progress" | "done";
  githubRepo: string;
  githubUrl: string;
  linearId: string;
  linearUrl: string;
  labels: string[];
}

export interface LinearWorkflowState {
  id: string;
  name: string;
  type: string;
  color: string;
  position: number;
}

export interface LinearTeamInfo {
  id: string;
  key: string;
  name: string;
  states: LinearWorkflowState[];
}

export interface LinearProjectInfo {
  id: string;
  name: string;
  state: string;
  progress: number;
  targetDate: string | null;
  url: string;
}

export interface LinearCycleInfo {
  id: string;
  name: string;
  number: number;
  progress: number;
  startsAt: string | null;
  endsAt: string | null;
  teamKey: string;
  teamName: string;
}

export interface LinearIssueItem {
  id: string;
  identifier: string;
  title: string;
  description: string;
  priority: number;
  priorityLabel: string;
  url: string;
  dueDate: string | null;
  updatedAt: string;
  stateId: string;
  stateName: string;
  stateType: string;
  stateColor: string;
  teamId: string;
  teamKey: string;
  teamName: string;
  projectName: string;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  labels: { name: string; color: string }[];
  officeId: OfficeId | null;
  officeLabel: string;
  isAssignedToMe: boolean;
  isPending: boolean;
}

export interface LinearProgressSummary {
  total: number;
  completed: number;
  started: number;
  unstarted: number;
  backlog: number;
  canceled: number;
  pending: number;
  completionPct: number;
}

export interface LinearOverviewResponse {
  ok: boolean;
  configured: boolean;
  organization: { id: string; name: string; urlKey: string } | null;
  viewer: { id: string; name: string; email: string } | null;
  teams: LinearTeamInfo[];
  projects: LinearProjectInfo[];
  cycles: LinearCycleInfo[];
  issues: LinearIssueItem[];
  myIssues: LinearIssueItem[];
  myPendingIssues: LinearIssueItem[];
  pendingOffices: OfficeId[];
  progress: LinearProgressSummary;
  myProgress: LinearProgressSummary;
  error?: string;
}

const SAFE_REPO_RE = /^[a-zA-Z0-9_.-]{1,64}\/[a-zA-Z0-9_.-]{1,100}$/;
const SAFE_BRANCH_RE = /^[a-zA-Z0-9_.\-/]{1,120}$/;
const SAFE_PATH_RE = /^[a-zA-Z0-9_.\-/]{1,260}$/;
const SAFE_LINEAR_ID_RE = /^[a-zA-Z0-9\-]{8,64}$/;

const OFFICE_LABELS: Record<OfficeId, string> = {
  "c-vaxur-studio": "VAXUR Studio",
  "c-vaxur-ai": "VAXUR AI",
  "c-vaxur-innova": "VAXUR Innova",
  "c-vaxur-numbers": "VAXUR Numbers",
};

const DIVISION_TO_OFFICE: Record<string, OfficeId> = {
  studio: "c-vaxur-studio",
  ai: "c-vaxur-ai",
  innova: "c-vaxur-innova",
  numbers: "c-vaxur-numbers",
};

function mapGithubState(state: unknown, labels: string[]): "todo" | "in_progress" | "done" {
  if (state === "closed") return "done";
  const lower = labels.map((l) => l.toLowerCase());
  if (lower.some((l) => l.includes("progress") || l.includes("wip") || l.includes("doing"))) {
    return "in_progress";
  }
  return "todo";
}

function inferOfficeIdFromLinear(
  teamKey: string,
  teamName: string,
  projectName: string,
  labels: string[],
  fallbackDivision?: string,
): OfficeId | null {
  const haystack = [teamKey, teamName, projectName, ...labels].join(" ").toLowerCase();
  if (/\b(studio|web|design|diseño|brand|branding|ui|ux|frontend)\b/.test(haystack)) {
    return "c-vaxur-studio";
  }
  if (/\b(ai|ia|llm|ml|model|modelo|agent|agente|neural)\b/.test(haystack)) {
    return "c-vaxur-ai";
  }
  if (/\b(innova|r&d|rnd|lab|prototype|prototipo|hardware|product|producto)\b/.test(haystack)) {
    return "c-vaxur-innova";
  }
  if (/\b(numbers|finance|finanzas|accounting|contabilidad|data|analytics|ops|metrics|metricas)\b/.test(haystack)) {
    return "c-vaxur-numbers";
  }
  const divKey = String(fallbackDivision || "").trim().toLowerCase();
  return DIVISION_TO_OFFICE[divKey] ?? null;
}

function summarizeProgress(issues: LinearIssueItem[]): LinearProgressSummary {
  let completed = 0;
  let started = 0;
  let unstarted = 0;
  let backlog = 0;
  let canceled = 0;
  for (const item of issues) {
    if (item.stateType === "completed") completed += 1;
    else if (item.stateType === "started") started += 1;
    else if (item.stateType === "unstarted") unstarted += 1;
    else if (item.stateType === "canceled") canceled += 1;
    else backlog += 1;
  }
  const activeTotal = issues.length - canceled;
  const pending = started + unstarted + backlog;
  const completionPct = activeTotal > 0 ? Math.round((completed / activeTotal) * 100) : 0;
  return {
    total: issues.length,
    completed,
    started,
    unstarted,
    backlog,
    canceled,
    pending,
    completionPct,
  };
}

function buildLinearAuthHeader(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.startsWith("lin_api_")) return trimmed;
  if (trimmed.startsWith("Bearer ")) return trimmed;
  return trimmed;
}

async function linearGraphql<T>(
  env: AppEnv,
  query: string,
  variables?: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  if (!env.LINEAR_API_KEY) {
    return {
      ok: false,
      status: 503,
      error: "LINEAR_API_KEY no está configurada en el servidor.",
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: buildLinearAuthHeader(env.LINEAR_API_KEY),
      },
      body: JSON.stringify({ query, variables: variables ?? {} }),
      signal: controller.signal,
    });
    const raw = (await res.json().catch(() => null)) as {
      data?: T;
      errors?: { message?: string }[];
    } | null;

    if (!res.ok) {
      const msg =
        res.status === 401 || res.status === 403
          ? "La clave LINEAR_API_KEY es inválida o ha expirado."
          : raw?.errors?.[0]?.message || `Error de Linear (${res.status}).`;
      return { ok: false, status: res.status, error: msg };
    }
    if (raw?.errors?.length) {
      return {
        ok: false,
        status: 400,
        error: String(raw.errors[0]?.message || "Error consultando Linear.").slice(0, 220),
      };
    }
    if (!raw?.data) {
      return { ok: false, status: 502, error: "Respuesta vacía de Linear." };
    }
    return { ok: true, data: raw.data };
  } catch {
    return {
      ok: false,
      status: 502,
      error: "No se pudo conectar con la API de Linear en este momento.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

function buildGithubHeaders(env: AppEnv): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "VAXUR-HQ-Workspace/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
}

export function getIntegrationsStatus(env: AppEnv) {
  return {
    githubConfigured: Boolean(env.GITHUB_TOKEN),
    linearConfigured: Boolean(env.LINEAR_API_KEY),
    defaultRepo: env.GITHUB_DEFAULT_REPO || "",
  };
}

// ── LINEAR API ───────────────────────────────────────────────────────────────

export async function fetchLinearOverview(
  env: AppEnv,
  userEmail: string,
  userDivision = "",
): Promise<LinearOverviewResponse> {
  const emptyProgress = summarizeProgress([]);
  if (!env.LINEAR_API_KEY) {
    return {
      ok: true,
      configured: false,
      organization: null,
      viewer: null,
      teams: [],
      projects: [],
      cycles: [],
      issues: [],
      myIssues: [],
      myPendingIssues: [],
      pendingOffices: [],
      progress: emptyProgress,
      myProgress: emptyProgress,
      error: "Configura LINEAR_API_KEY en Settings → Secrets para conectar la Estación Linear.",
    };
  }

  const query = `
    query VaxurLinearOverview {
      organization { id name urlKey }
      viewer { id name email }
      teams(first: 25) {
        nodes {
          id
          key
          name
          states(first: 30) {
            nodes { id name type color position }
          }
        }
      }
      projects(first: 25) {
        nodes { id name state progress targetDate url }
      }
      cycles(first: 10, filter: { isActive: { eq: true } }) {
        nodes {
          id
          name
          number
          progress
          startsAt
          endsAt
          team { id key name }
        }
      }
      issues(first: 100, orderBy: updatedAt) {
        nodes {
          id
          identifier
          title
          description
          priority
          priorityLabel
          url
          dueDate
          updatedAt
          state { id name type color }
          assignee { id name email }
          team { id key name }
          project { id name }
          labels(first: 8) {
            nodes { id name color }
          }
        }
      }
    }
  `;

  type RawOverview = {
    organization?: { id?: string; name?: string; urlKey?: string } | null;
    viewer?: { id?: string; name?: string; email?: string } | null;
    teams?: {
      nodes?: {
        id?: string;
        key?: string;
        name?: string;
        states?: { nodes?: LinearWorkflowState[] };
      }[];
    };
    projects?: {
      nodes?: {
        id?: string;
        name?: string;
        state?: string;
        progress?: number;
        targetDate?: string | null;
        url?: string;
      }[];
    };
    cycles?: {
      nodes?: {
        id?: string;
        name?: string;
        number?: number;
        progress?: number;
        startsAt?: string | null;
        endsAt?: string | null;
        team?: { id?: string; key?: string; name?: string } | null;
      }[];
    };
    issues?: {
      nodes?: {
        id?: string;
        identifier?: string;
        title?: string;
        description?: string | null;
        priority?: number;
        priorityLabel?: string;
        url?: string;
        dueDate?: string | null;
        updatedAt?: string;
        state?: { id?: string; name?: string; type?: string; color?: string } | null;
        assignee?: { id?: string; name?: string; email?: string } | null;
        team?: { id?: string; key?: string; name?: string } | null;
        project?: { id?: string; name?: string } | null;
        labels?: { nodes?: { id?: string; name?: string; color?: string }[] };
      }[];
    };
  };

  const res = await linearGraphql<RawOverview>(env, query);
  if (!res.ok) {
    return {
      ok: false,
      configured: true,
      organization: null,
      viewer: null,
      teams: [],
      projects: [],
      cycles: [],
      issues: [],
      myIssues: [],
      myPendingIssues: [],
      pendingOffices: [],
      progress: emptyProgress,
      myProgress: emptyProgress,
      error: res.error,
    };
  }

  const d = res.data;
  const organization = d.organization?.id
    ? {
        id: String(d.organization.id),
        name: String(d.organization.name || ""),
        urlKey: String(d.organization.urlKey || ""),
      }
    : null;
  const viewer = d.viewer?.id
    ? {
        id: String(d.viewer.id),
        name: String(d.viewer.name || ""),
        email: String(d.viewer.email || "").toLowerCase(),
      }
    : null;

  const teams: LinearTeamInfo[] = (d.teams?.nodes ?? []).map((t) => ({
    id: String(t.id || ""),
    key: String(t.key || ""),
    name: String(t.name || ""),
    states: (t.states?.nodes ?? [])
      .map((s) => ({
        id: String(s.id || ""),
        name: String(s.name || ""),
        type: String(s.type || "unstarted"),
        color: String(s.color || "#64748b"),
        position: Number(s.position || 0),
      }))
      .sort((a, b) => a.position - b.position),
  }));

  const projects: LinearProjectInfo[] = (d.projects?.nodes ?? []).map((p) => ({
    id: String(p.id || ""),
    name: String(p.name || ""),
    state: String(p.state || ""),
    progress: Math.round(Math.max(0, Math.min(1, Number(p.progress || 0))) * 100),
    targetDate: p.targetDate ? String(p.targetDate) : null,
    url: String(p.url || ""),
  }));

  const cycles: LinearCycleInfo[] = (d.cycles?.nodes ?? []).map((c) => ({
    id: String(c.id || ""),
    name: String(c.name || `Cycle ${c.number ?? ""}`),
    number: Number(c.number || 0),
    progress: Math.round(Math.max(0, Math.min(1, Number(c.progress || 0))) * 100),
    startsAt: c.startsAt ? String(c.startsAt) : null,
    endsAt: c.endsAt ? String(c.endsAt) : null,
    teamKey: String(c.team?.key || ""),
    teamName: String(c.team?.name || ""),
  }));

  const cleanUserEmail = userEmail.trim().toLowerCase();

  const issues: LinearIssueItem[] = (d.issues?.nodes ?? []).map((n) => {
    const labels = (n.labels?.nodes ?? []).map((l) => ({
      name: String(l.name || ""),
      color: String(l.color || "#64748b"),
    }));
    const assigneeEmail = String(n.assignee?.email || "").trim().toLowerCase();
    const isAssignedToMe = Boolean(
      (cleanUserEmail && assigneeEmail && assigneeEmail === cleanUserEmail) ||
        (viewer && cleanUserEmail && viewer.email === cleanUserEmail && n.assignee?.id === viewer.id),
    );
    const stateType = String(n.state?.type || "unstarted");
    const isPending = stateType !== "completed" && stateType !== "canceled";
    const teamKey = String(n.team?.key || "");
    const teamName = String(n.team?.name || "");
    const projectName = String(n.project?.name || "");
    const officeId = inferOfficeIdFromLinear(
      teamKey,
      teamName,
      projectName,
      labels.map((l) => l.name),
      isAssignedToMe ? userDivision : "",
    );

    return {
      id: String(n.id || ""),
      identifier: String(n.identifier || ""),
      title: String(n.title || "").slice(0, 180),
      description: String(n.description || "").slice(0, 800),
      priority: Number(n.priority || 0),
      priorityLabel: String(n.priorityLabel || "Sin prioridad"),
      url: String(n.url || ""),
      dueDate: n.dueDate ? String(n.dueDate) : null,
      updatedAt: String(n.updatedAt || ""),
      stateId: String(n.state?.id || ""),
      stateName: String(n.state?.name || "Backlog"),
      stateType,
      stateColor: String(n.state?.color || "#64748b"),
      teamId: String(n.team?.id || ""),
      teamKey,
      teamName,
      projectName,
      assigneeId: String(n.assignee?.id || ""),
      assigneeName: String(n.assignee?.name || ""),
      assigneeEmail,
      labels,
      officeId,
      officeLabel: officeId ? OFFICE_LABELS[officeId] : teamName || "General",
      isAssignedToMe,
      isPending,
    };
  });

  const myIssues = issues.filter((i) => i.isAssignedToMe);
  const myPendingIssues = myIssues.filter((i) => i.isPending);
  const pendingOffices = Array.from(
    new Set(myPendingIssues.map((i) => i.officeId).filter((o): o is OfficeId => Boolean(o))),
  );

  return {
    ok: true,
    configured: true,
    organization,
    viewer,
    teams,
    projects,
    cycles,
    issues,
    myIssues,
    myPendingIssues,
    pendingOffices,
    progress: summarizeProgress(issues),
    myProgress: summarizeProgress(myIssues),
  };
}

export async function updateLinearIssueState(
  env: AppEnv,
  issueId: string,
  stateId: string,
): Promise<{
  ok: boolean;
  issue?: { id: string; identifier: string; stateId: string; stateName: string; stateType: string; stateColor: string };
  error?: string;
}> {
  if (!SAFE_LINEAR_ID_RE.test(issueId) || !SAFE_LINEAR_ID_RE.test(stateId)) {
    return { ok: false, error: "Identificador de tarea o estado de Linear inválido." };
  }
  const mutation = `
    mutation VaxurUpdateIssueState($id: String!, $stateId: String!) {
      issueUpdate(id: $id, input: { stateId: $stateId }) {
        success
        issue {
          id
          identifier
          state { id name type color }
        }
      }
    }
  `;
  type ResType = {
    issueUpdate?: {
      success?: boolean;
      issue?: {
        id: string;
        identifier: string;
        state: { id: string; name: string; type: string; color: string };
      };
    };
  };
  const res = await linearGraphql<ResType>(env, mutation, { id: issueId, stateId });
  if (!res.ok) return { ok: false, error: res.error };
  const updated = res.data.issueUpdate?.issue;
  if (!res.data.issueUpdate?.success || !updated) {
    return { ok: false, error: "Linear no pudo actualizar el estado de la tarea." };
  }
  return {
    ok: true,
    issue: {
      id: updated.id,
      identifier: updated.identifier,
      stateId: updated.state.id,
      stateName: updated.state.name,
      stateType: updated.state.type,
      stateColor: updated.state.color,
    },
  };
}

export async function addLinearIssueComment(
  env: AppEnv,
  issueId: string,
  body: string,
): Promise<{ ok: boolean; commentId?: string; url?: string; error?: string }> {
  if (!SAFE_LINEAR_ID_RE.test(issueId)) {
    return { ok: false, error: "Identificador de tarea de Linear inválido." };
  }
  const cleanBody = body.trim().slice(0, 2000);
  if (!cleanBody) {
    return { ok: false, error: "Escribe un comentario antes de publicarlo." };
  }
  const mutation = `
    mutation VaxurAddComment($issueId: String!, $body: String!) {
      commentCreate(input: { issueId: $issueId, body: $body }) {
        success
        comment { id url }
      }
    }
  `;
  type ResType = {
    commentCreate?: {
      success?: boolean;
      comment?: { id?: string; url?: string };
    };
  };
  const res = await linearGraphql<ResType>(env, mutation, { issueId, body: cleanBody });
  if (!res.ok) return { ok: false, error: res.error };
  if (!res.data.commentCreate?.success) {
    return { ok: false, error: "No se pudo publicar el comentario en Linear." };
  }
  return {
    ok: true,
    commentId: res.data.commentCreate.comment?.id || "",
    url: res.data.commentCreate.comment?.url || "",
  };
}

// ── GITHUB REST API ──────────────────────────────────────────────────────────

export async function fetchGitHubRepos(env: AppEnv): Promise<{
  ok: boolean;
  configured: boolean;
  defaultRepo: string;
  repos: {
    fullName: string;
    description: string;
    defaultBranch: string;
    private: boolean;
    htmlUrl: string;
    updatedAt: string;
    canPush: boolean;
  }[];
  error?: string;
}> {
  const defaultRepo = env.GITHUB_DEFAULT_REPO || "";
  if (!env.GITHUB_TOKEN) {
    return {
      ok: true,
      configured: false,
      defaultRepo,
      repos: [],
      error: "Configura GITHUB_TOKEN en Settings → Secrets para conectar los repositorios de GitHub.",
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      "https://api.github.com/user/repos?sort=updated&per_page=30&affiliation=owner,collaborator,organization_member",
      { headers: buildGithubHeaders(env), signal: controller.signal },
    );
    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        defaultRepo,
        repos: [],
        error:
          res.status === 401 || res.status === 403
            ? "Token GITHUB_TOKEN inválido o sin permisos."
            : `Error de GitHub (${res.status}).`,
      };
    }
    const raw = (await res.json()) as unknown;
    const list = Array.isArray(raw) ? raw : [];
    const repos = list
      .map((r: Record<string, unknown>) => ({
        fullName: String(r.full_name || ""),
        description: String(r.description || "").slice(0, 160),
        defaultBranch: String(r.default_branch || "main"),
        private: Boolean(r.private),
        htmlUrl: String(r.html_url || ""),
        updatedAt: String(r.updated_at || ""),
        canPush: Boolean(
          r.permissions && typeof r.permissions === "object"
            ? (r.permissions as { push?: boolean }).push
            : true,
        ),
      }))
      .filter((r) => SAFE_REPO_RE.test(r.fullName));

    if (defaultRepo && SAFE_REPO_RE.test(defaultRepo)) {
      repos.sort((a, b) => (a.fullName === defaultRepo ? -1 : b.fullName === defaultRepo ? 1 : 0));
    }

    return { ok: true, configured: true, defaultRepo, repos };
  } catch {
    return {
      ok: false,
      configured: true,
      defaultRepo,
      repos: [],
      error: "No se pudo conectar con GitHub en este momento.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchGitHubOverview(
  env: AppEnv,
  rawRepo: string,
  rawBranch = "",
  rawDir = "",
): Promise<{
  ok: boolean;
  configured: boolean;
  repo: string;
  branch: string;
  dir: string;
  branches: string[];
  commits: { sha: string; shortSha: string; message: string; author: string; date: string; htmlUrl: string }[];
  pulls: { number: number; title: string; author: string; headRef: string; htmlUrl: string; updatedAt: string }[];
  issues: NormalizedExternalTask[];
  files: { name: string; path: string; type: "file" | "dir"; size: number }[];
  error?: string;
}> {
  const repo = (rawRepo || env.GITHUB_DEFAULT_REPO || "").trim();
  const empty = {
    ok: true,
    configured: Boolean(env.GITHUB_TOKEN),
    repo,
    branch: "",
    dir: "",
    branches: [],
    commits: [],
    pulls: [],
    issues: [],
    files: [],
  };
  if (!repo) {
    return { ...empty, error: "Selecciona un repositorio de GitHub para ver código, commits y PRs." };
  }
  if (!SAFE_REPO_RE.test(repo)) {
    return { ...empty, ok: false, error: "Formato de repositorio inválido (usa owner/repo)." };
  }
  const cleanBranch = rawBranch.trim();
  if (cleanBranch && !SAFE_BRANCH_RE.test(cleanBranch)) {
    return { ...empty, ok: false, error: "Nombre de rama inválido." };
  }
  const cleanDir = rawDir.trim().replace(/^\/+|\/+$/g, "");
  if (cleanDir && (!SAFE_PATH_RE.test(cleanDir) || cleanDir.includes(".."))) {
    return { ...empty, ok: false, error: "Ruta de carpeta inválida." };
  }

  const headers = buildGithubHeaders(env);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const [repoRes, branchesRes, pullsRes, issuesRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${repo}`, { headers, signal: controller.signal }),
      fetch(`https://api.github.com/repos/${repo}/branches?per_page=20`, { headers, signal: controller.signal }),
      fetch(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=15`, { headers, signal: controller.signal }),
      fetch(`https://api.github.com/repos/${repo}/issues?state=open&per_page=20&sort=updated`, { headers, signal: controller.signal }),
    ]);

    if (!repoRes.ok) {
      return {
        ...empty,
        ok: false,
        error:
          repoRes.status === 404
            ? "Repositorio no encontrado o privado (revisa GITHUB_TOKEN)."
            : `Error de GitHub (${repoRes.status}).`,
      };
    }

    const repoMeta = (await repoRes.json()) as { default_branch?: string };
    const branch = cleanBranch || String(repoMeta.default_branch || "main");
    const branchesRaw = branchesRes.ok ? ((await branchesRes.json()) as unknown) : [];
    const branches = Array.isArray(branchesRaw)
      ? branchesRaw.map((b: Record<string, unknown>) => String(b.name || "")).filter(Boolean)
      : [branch];

    const encodedBranch = encodeURIComponent(branch);
    const contentsPath = cleanDir
      ? `https://api.github.com/repos/${repo}/contents/${cleanDir.split("/").map(encodeURIComponent).join("/")}?ref=${encodedBranch}`
      : `https://api.github.com/repos/${repo}/contents?ref=${encodedBranch}`;

    const [commitsRes, contentsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${repo}/commits?sha=${encodedBranch}&per_page=15`, {
        headers,
        signal: controller.signal,
      }),
      fetch(contentsPath, { headers, signal: controller.signal }),
    ]);

    const commitsRaw = commitsRes.ok ? ((await commitsRes.json()) as unknown) : [];
    const commits = Array.isArray(commitsRaw)
      ? commitsRaw.slice(0, 15).map((c: Record<string, unknown>) => {
          const sha = String(c.sha || "");
          const commitObj = (c.commit as Record<string, unknown>) || {};
          const authorObj = (commitObj.author as Record<string, unknown>) || {};
          return {
            sha,
            shortSha: sha.slice(0, 7),
            message: String(commitObj.message || "").split("\n")[0].slice(0, 140),
            author: String(authorObj.name || ""),
            date: String(authorObj.date || ""),
            htmlUrl: String(c.html_url || ""),
          };
        })
      : [];

    const pullsRaw = pullsRes.ok ? ((await pullsRes.json()) as unknown) : [];
    const pulls = Array.isArray(pullsRaw)
      ? pullsRaw.slice(0, 15).map((p: Record<string, unknown>) => {
          const userObj = (p.user as Record<string, unknown>) || {};
          const headObj = (p.head as Record<string, unknown>) || {};
          return {
            number: Number(p.number || 0),
            title: String(p.title || "").slice(0, 140),
            author: String(userObj.login || ""),
            headRef: String(headObj.ref || ""),
            htmlUrl: String(p.html_url || ""),
            updatedAt: String(p.updated_at || ""),
          };
        })
      : [];

    const issuesRaw = issuesRes.ok ? ((await issuesRes.json()) as unknown) : [];
    const issues: NormalizedExternalTask[] = Array.isArray(issuesRaw)
      ? issuesRaw
          .filter((item: Record<string, unknown>) => !item.pull_request)
          .slice(0, 20)
          .map((item: Record<string, unknown>) => {
            const num = typeof item.number === "number" ? item.number : 0;
            const labels = Array.isArray(item.labels)
              ? item.labels
                  .map((l) => (l && typeof l === "object" && "name" in l ? String((l as { name?: unknown }).name || "") : ""))
                  .filter(Boolean)
                  .slice(0, 4)
              : [];
            return {
              id: `gh-${repo.replace(/[^a-zA-Z0-9_-]/g, "_")}-${num}`,
              source: "github",
              externalKey: `GH #${num}`,
              title: String(item.title || `Issue #${num}`).slice(0, 140),
              status: mapGithubState(item.state, labels),
              githubRepo: repo,
              githubUrl: typeof item.html_url === "string" ? item.html_url.slice(0, 320) : "",
              linearId: "",
              linearUrl: "",
              labels,
            };
          })
      : [];

    const contentsRaw = contentsRes.ok ? ((await contentsRes.json()) as unknown) : [];
    const files = Array.isArray(contentsRaw)
      ? contentsRaw
          .map((f: Record<string, unknown>) => ({
            name: String(f.name || ""),
            path: String(f.path || ""),
            type: (f.type === "dir" ? "dir" : "file") as "file" | "dir",
            size: Number(f.size || 0),
          }))
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1))
      : [];

    return {
      ok: true,
      configured: Boolean(env.GITHUB_TOKEN),
      repo,
      branch,
      dir: cleanDir,
      branches,
      commits,
      pulls,
      issues,
      files,
    };
  } catch {
    return {
      ...empty,
      ok: false,
      error: "No se pudo consultar el repositorio en GitHub.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchGitHubFile(
  env: AppEnv,
  rawRepo: string,
  rawPath: string,
  rawBranch = "",
): Promise<{
  ok: boolean;
  repo: string;
  path: string;
  branch: string;
  sha: string;
  content: string;
  htmlUrl: string;
  error?: string;
}> {
  const repo = rawRepo.trim();
  const filePath = rawPath.trim().replace(/^\/+/, "");
  const branch = rawBranch.trim();
  const base = { ok: false, repo, path: filePath, branch, sha: "", content: "", htmlUrl: "" };
  if (!SAFE_REPO_RE.test(repo)) return { ...base, error: "Repositorio inválido." };
  if (!filePath || !SAFE_PATH_RE.test(filePath) || filePath.includes("..")) {
    return { ...base, error: "Ruta de archivo inválida." };
  }
  if (branch && !SAFE_BRANCH_RE.test(branch)) {
    return { ...base, error: "Rama inválida." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
    const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : "";
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/${encodedPath}${refQuery}`, {
      headers: buildGithubHeaders(env),
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ...base,
        error: res.status === 404 ? "Archivo no encontrado en esta rama." : `Error GitHub (${res.status}).`,
      };
    }
    const raw = (await res.json()) as {
      type?: string;
      size?: number;
      sha?: string;
      content?: string;
      encoding?: string;
      html_url?: string;
    };
    if (raw.type !== "file") {
      return { ...base, error: "La ruta seleccionada es un directorio, no un archivo." };
    }
    if ((raw.size ?? 0) > 220_000) {
      return { ...base, error: "El archivo supera los 220 KB para edición directa desde el PC." };
    }
    const decoded =
      raw.encoding === "base64" && typeof raw.content === "string"
        ? Buffer.from(raw.content.replace(/\n/g, ""), "base64").toString("utf8")
        : String(raw.content || "");
    return {
      ok: true,
      repo,
      path: filePath,
      branch,
      sha: String(raw.sha || ""),
      content: decoded,
      htmlUrl: String(raw.html_url || ""),
    };
  } catch {
    return { ...base, error: "No se pudo descargar el archivo desde GitHub." };
  } finally {
    clearTimeout(timeout);
  }
}

export async function publishGitHubFileCommit(
  env: AppEnv,
  input: {
    repo: string;
    branch: string;
    path: string;
    content: string;
    message: string;
    sha?: string;
    linearIssueId?: string;
    githubIssueNumber?: number;
    authorName?: string;
    authorEmail?: string;
  },
): Promise<{
  ok: boolean;
  commitSha?: string;
  commitUrl?: string;
  fileUrl?: string;
  linearCommented?: boolean;
  githubCommented?: boolean;
  error?: string;
}> {
  if (!env.GITHUB_TOKEN) {
    return {
      ok: false,
      error: "GITHUB_TOKEN no está configurada en el servidor. No se pueden publicar commits.",
    };
  }
  const repo = String(input.repo || "").trim();
  const branch = String(input.branch || "").trim();
  const filePath = String(input.path || "").trim().replace(/^\/+/, "");
  const message = String(input.message || "").trim().slice(0, 200);
  const content = String(input.content ?? "");
  const sha = String(input.sha || "").trim();

  if (!SAFE_REPO_RE.test(repo)) return { ok: false, error: "Repositorio inválido (usa owner/repo)." };
  if (!branch || !SAFE_BRANCH_RE.test(branch)) return { ok: false, error: "Rama de destino inválida." };
  if (!filePath || !SAFE_PATH_RE.test(filePath) || filePath.includes("..")) {
    return { ok: false, error: "Ruta de archivo inválida." };
  }
  if (message.length < 3) return { ok: false, error: "Escribe un mensaje de commit (mín. 3 caracteres)." };
  if (Buffer.byteLength(content, "utf8") > 240_000) {
    return { ok: false, error: "El contenido supera el límite de 240 KB." };
  }

  const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
  const payload: Record<string, unknown> = {
    message,
    content: Buffer.from(content, "utf8").toString("base64"),
    branch,
  };
  if (sha && /^[a-f0-9]{40}$/i.test(sha)) {
    payload.sha = sha;
  }
  if (input.authorName && input.authorEmail) {
    payload.committer = {
      name: input.authorName.slice(0, 80),
      email: input.authorEmail.slice(0, 120),
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/${encodedPath}`, {
      method: "PUT",
      headers: {
        ...buildGithubHeaders(env),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const raw = (await res.json().catch(() => null)) as {
      commit?: { sha?: string; html_url?: string };
      content?: { html_url?: string; sha?: string };
      message?: string;
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 409
            ? "Conflicto de versión (SHA desactualizado). Recarga el archivo antes de publicar."
            : res.status === 403 || res.status === 401
              ? "GITHUB_TOKEN no tiene permiso de escritura (contents:write) en este repositorio."
              : String(raw?.message || `Error publicando en GitHub (${res.status}).`).slice(0, 220),
      };
    }

    const commitSha = String(raw?.commit?.sha || "");
    const commitUrl = String(raw?.commit?.html_url || "");
    const fileUrl = String(raw?.content?.html_url || "");

    let linearCommented = false;
    if (input.linearIssueId && SAFE_LINEAR_ID_RE.test(input.linearIssueId) && env.LINEAR_API_KEY) {
      const commentBody = `Cambio publicado desde VAXUR HUB PC (${repo}@${branch}): \`${filePath}\`\n\n> ${message}${commitUrl ? `\n\nCommit: [${commitSha.slice(0, 7)}](${commitUrl})` : ""}`;
      const cRes = await addLinearIssueComment(env, input.linearIssueId, commentBody);
      linearCommented = cRes.ok;
    }

    let githubCommented = false;
    const ghIssueNum = Number(input.githubIssueNumber || 0);
    if (Number.isInteger(ghIssueNum) && ghIssueNum > 0 && env.GITHUB_TOKEN) {
      const commentBody = `Cambio publicado desde VAXUR HUB PC (\`${branch}\`): \`${filePath}\`\n\n> ${message}${commitUrl ? `\n\nCommit: [${commitSha.slice(0, 7)}](${commitUrl})` : ""}`;
      const cRes = await addGitHubIssueComment(env, repo, ghIssueNum, commentBody);
      githubCommented = cRes.ok;
    }

    return { ok: true, commitSha, commitUrl, fileUrl, linearCommented, githubCommented };
  } catch {
    return { ok: false, error: "Error de red publicando el cambio en GitHub." };
  } finally {
    clearTimeout(timeout);
  }
}

export interface GitHubStationIssue {
  id: string;
  number: number;
  identifier: string;
  repo: string;
  title: string;
  state: "open" | "closed";
  isPending: boolean;
  htmlUrl: string;
  updatedAt: string;
  author: string;
  assignees: string[];
  labels: { name: string; color: string }[];
  officeId: OfficeId | null;
  officeLabel: string;
}

export interface GitHubStationRepo {
  fullName: string;
  description: string;
  defaultBranch: string;
  private: boolean;
  htmlUrl: string;
  updatedAt: string;
  canPush: boolean;
  openIssuesCount: number;
  closedIssuesCount: number;
  completionPct: number;
  officeId: OfficeId | null;
  officeLabel: string;
}

export interface GitHubStationOverview {
  ok: boolean;
  configured: boolean;
  defaultRepo: string;
  viewer: { login: string; name: string; htmlUrl: string } | null;
  repos: GitHubStationRepo[];
  issues: GitHubStationIssue[];
  openIssues: GitHubStationIssue[];
  pendingOffices: OfficeId[];
  pulls: {
    repo: string;
    number: number;
    title: string;
    author: string;
    headRef: string;
    htmlUrl: string;
    updatedAt: string;
  }[];
  commits: {
    repo: string;
    sha: string;
    shortSha: string;
    message: string;
    author: string;
    date: string;
    htmlUrl: string;
  }[];
  progress: {
    total: number;
    completed: number;
    open: number;
    completionPct: number;
  };
  error?: string;
}

export async function fetchGitHubStationOverview(
  env: AppEnv,
  fallbackDivision = "",
): Promise<GitHubStationOverview> {
  const defaultRepo = env.GITHUB_DEFAULT_REPO || "";
  const empty: GitHubStationOverview = {
    ok: true,
    configured: Boolean(env.GITHUB_TOKEN),
    defaultRepo,
    viewer: null,
    repos: [],
    issues: [],
    openIssues: [],
    pendingOffices: [],
    pulls: [],
    commits: [],
    progress: { total: 0, completed: 0, open: 0, completionPct: 0 },
  };
  if (!env.GITHUB_TOKEN) {
    return {
      ...empty,
      configured: false,
      error: "Configura GITHUB_TOKEN en Settings → Secrets para sincronizar tus repositorios, issues y commits reales de GitHub.",
    };
  }

  const headers = buildGithubHeaders(env);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const [viewerRes, reposRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers, signal: controller.signal }),
      fetch(
        "https://api.github.com/user/repos?sort=updated&per_page=15&affiliation=owner,collaborator,organization_member",
        { headers, signal: controller.signal },
      ),
    ]);

    if (!reposRes.ok) {
      return {
        ...empty,
        ok: false,
        error:
          reposRes.status === 401 || reposRes.status === 403
            ? "Token GITHUB_TOKEN inválido o sin permisos suficientes."
            : `Error consultando GitHub (${reposRes.status}).`,
      };
    }

    let viewer: { login: string; name: string; htmlUrl: string } | null = null;
    if (viewerRes.ok) {
      const vRaw = (await viewerRes.json().catch(() => null)) as Record<string, unknown> | null;
      if (vRaw?.login) {
        viewer = {
          login: String(vRaw.login),
          name: String(vRaw.name || vRaw.login),
          htmlUrl: String(vRaw.html_url || ""),
        };
      }
    }

    const rawRepos = (await reposRes.json()) as unknown;
    const repoList = (Array.isArray(rawRepos) ? rawRepos : [])
      .map((r: Record<string, unknown>) => ({
        fullName: String(r.full_name || ""),
        description: String(r.description || "").slice(0, 160),
        defaultBranch: String(r.default_branch || "main"),
        private: Boolean(r.private),
        htmlUrl: String(r.html_url || ""),
        updatedAt: String(r.updated_at || ""),
        canPush: Boolean(
          r.permissions && typeof r.permissions === "object"
            ? (r.permissions as { push?: boolean }).push
            : true,
        ),
      }))
      .filter((r) => SAFE_REPO_RE.test(r.fullName));

    if (defaultRepo && SAFE_REPO_RE.test(defaultRepo)) {
      repoList.sort((a, b) => (a.fullName === defaultRepo ? -1 : b.fullName === defaultRepo ? 1 : 0));
    }

    const inspectRepos = repoList.slice(0, 6);
    const perRepoResults = await Promise.all(
      inspectRepos.map(async (repoInfo) => {
        try {
          const [issuesRes, pullsRes, commitsRes] = await Promise.all([
            fetch(
              `https://api.github.com/repos/${repoInfo.fullName}/issues?state=all&per_page=30&sort=updated`,
              { headers, signal: controller.signal },
            ),
            fetch(
              `https://api.github.com/repos/${repoInfo.fullName}/pulls?state=open&per_page=10`,
              { headers, signal: controller.signal },
            ),
            fetch(
              `https://api.github.com/repos/${repoInfo.fullName}/commits?per_page=6`,
              { headers, signal: controller.signal },
            ),
          ]);

          const issuesJson = issuesRes.ok ? ((await issuesRes.json().catch(() => [])) as unknown) : [];
          const pullsJson = pullsRes.ok ? ((await pullsRes.json().catch(() => [])) as unknown) : [];
          const commitsJson = commitsRes.ok ? ((await commitsRes.json().catch(() => [])) as unknown) : [];

          const issues: GitHubStationIssue[] = (Array.isArray(issuesJson) ? issuesJson : [])
            .filter((item: Record<string, unknown>) => !item.pull_request)
            .map((item: Record<string, unknown>) => {
              const num = Number(item.number || 0);
              const rawLabels = Array.isArray(item.labels) ? item.labels : [];
              const labels = rawLabels
                .map((l) => {
                  if (!l || typeof l !== "object") return null;
                  const obj = l as { name?: unknown; color?: unknown };
                  const name = String(obj.name || "").trim();
                  if (!name) return null;
                  const hex = String(obj.color || "64748b").replace(/^#/, "");
                  return { name, color: `#${/^[0-9a-f]{6}$/i.test(hex) ? hex : "64748b"}` };
                })
                .filter((x): x is { name: string; color: string } => Boolean(x))
                .slice(0, 4);
              const assignees = Array.isArray(item.assignees)
                ? item.assignees
                    .map((a) => (a && typeof a === "object" && "login" in a ? String((a as { login?: unknown }).login || "") : ""))
                    .filter(Boolean)
                : [];
              const title = String(item.title || `Issue #${num}`).slice(0, 160);
              const state: "open" | "closed" = item.state === "closed" ? "closed" : "open";
              const officeId = inferOfficeIdFromLinear(
                repoInfo.fullName,
                repoInfo.description,
                title,
                labels.map((l) => l.name),
                fallbackDivision,
              );
              const userObj = (item.user as Record<string, unknown>) || {};
              return {
                id: `gh-${repoInfo.fullName.replace(/[^a-zA-Z0-9_-]/g, "_")}-${num}`,
                number: num,
                identifier: `#${num}`,
                repo: repoInfo.fullName,
                title,
                state,
                isPending: state === "open",
                htmlUrl: String(item.html_url || ""),
                updatedAt: String(item.updated_at || ""),
                author: String(userObj.login || ""),
                assignees,
                labels,
                officeId,
                officeLabel: officeId ? OFFICE_LABELS[officeId] : repoInfo.fullName.split("/")[1] || repoInfo.fullName,
              };
            });

          const pulls = (Array.isArray(pullsJson) ? pullsJson : []).map((p: Record<string, unknown>) => {
            const userObj = (p.user as Record<string, unknown>) || {};
            const headObj = (p.head as Record<string, unknown>) || {};
            return {
              repo: repoInfo.fullName,
              number: Number(p.number || 0),
              title: String(p.title || "").slice(0, 140),
              author: String(userObj.login || ""),
              headRef: String(headObj.ref || ""),
              htmlUrl: String(p.html_url || ""),
              updatedAt: String(p.updated_at || ""),
            };
          });

          const commits = (Array.isArray(commitsJson) ? commitsJson : []).map((c: Record<string, unknown>) => {
            const sha = String(c.sha || "");
            const commitObj = (c.commit as Record<string, unknown>) || {};
            const authorObj = (commitObj.author as Record<string, unknown>) || {};
            return {
              repo: repoInfo.fullName,
              sha,
              shortSha: sha.slice(0, 7),
              message: String(commitObj.message || "").split("\n")[0].slice(0, 140),
              author: String(authorObj.name || ""),
              date: String(authorObj.date || ""),
              htmlUrl: String(c.html_url || ""),
            };
          });

          return { repo: repoInfo.fullName, issues, pulls, commits };
        } catch {
          return { repo: repoInfo.fullName, issues: [], pulls: [], commits: [] };
        }
      }),
    );

    const issuesByRepo = new Map<string, GitHubStationIssue[]>();
    const allIssues: GitHubStationIssue[] = [];
    const allPulls: GitHubStationOverview["pulls"] = [];
    const allCommits: GitHubStationOverview["commits"] = [];

    for (const r of perRepoResults) {
      issuesByRepo.set(r.repo, r.issues);
      allIssues.push(...r.issues);
      allPulls.push(...r.pulls);
      allCommits.push(...r.commits);
    }

    allIssues.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    allPulls.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    allCommits.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    const repos: GitHubStationRepo[] = repoList.map((r) => {
      const repoIssues = issuesByRepo.get(r.fullName) || [];
      const openIssuesCount = repoIssues.filter((i) => i.isPending).length;
      const closedIssuesCount = repoIssues.filter((i) => !i.isPending).length;
      const totalRepo = openIssuesCount + closedIssuesCount;
      const officeId = inferOfficeIdFromLinear(r.fullName, r.description, "", [], fallbackDivision);
      return {
        ...r,
        openIssuesCount,
        closedIssuesCount,
        completionPct: totalRepo > 0 ? Math.round((closedIssuesCount / totalRepo) * 100) : 0,
        officeId,
        officeLabel: officeId ? OFFICE_LABELS[officeId] : "General",
      };
    });

    const openIssues = allIssues.filter((i) => i.isPending);
    const completed = allIssues.length - openIssues.length;
    const total = allIssues.length;
    const pendingOfficesSet = new Set<OfficeId>();
    for (const item of openIssues) {
      if (item.officeId) pendingOfficesSet.add(item.officeId);
    }

    return {
      ok: true,
      configured: true,
      defaultRepo: defaultRepo || repos[0]?.fullName || "",
      viewer,
      repos,
      issues: allIssues,
      openIssues,
      pendingOffices: Array.from(pendingOfficesSet),
      pulls: allPulls.slice(0, 20),
      commits: allCommits.slice(0, 24),
      progress: {
        total,
        completed,
        open: openIssues.length,
        completionPct: total > 0 ? Math.round((completed / total) * 100) : 0,
      },
    };
  } catch {
    return {
      ...empty,
      ok: false,
      error: "No se pudo conectar con la API de GitHub en este momento.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function updateGitHubIssueState(
  env: AppEnv,
  rawRepo: string,
  issueNumber: number,
  state: "open" | "closed",
): Promise<{ ok: boolean; state?: string; error?: string }> {
  if (!env.GITHUB_TOKEN) {
    return { ok: false, error: "GITHUB_TOKEN no está configurada en el servidor." };
  }
  const repo = String(rawRepo || "").trim();
  if (!SAFE_REPO_RE.test(repo)) return { ok: false, error: "Repositorio inválido." };
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    return { ok: false, error: "Número de issue inválido." };
  }
  const cleanState: "open" | "closed" = state === "closed" ? "closed" : "open";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues/${issueNumber}`, {
      method: "PATCH",
      headers: { ...buildGithubHeaders(env), "Content-Type": "application/json" },
      body: JSON.stringify({ state: cleanState }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 403 || res.status === 401
            ? "GITHUB_TOKEN no tiene permiso para modificar issues (issues:write)."
            : `Error actualizando el issue en GitHub (${res.status}).`,
      };
    }
    return { ok: true, state: cleanState };
  } catch {
    return { ok: false, error: "Error de red actualizando el issue en GitHub." };
  } finally {
    clearTimeout(timeout);
  }
}

export async function addGitHubIssueComment(
  env: AppEnv,
  rawRepo: string,
  issueNumber: number,
  body: string,
): Promise<{ ok: boolean; htmlUrl?: string; error?: string }> {
  if (!env.GITHUB_TOKEN) {
    return { ok: false, error: "GITHUB_TOKEN no está configurada en el servidor." };
  }
  const repo = String(rawRepo || "").trim();
  if (!SAFE_REPO_RE.test(repo)) return { ok: false, error: "Repositorio inválido." };
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    return { ok: false, error: "Número de issue inválido." };
  }
  const cleanBody = String(body || "").trim().slice(0, 2000);
  if (!cleanBody) return { ok: false, error: "Escribe un comentario antes de enviarlo." };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues/${issueNumber}/comments`, {
      method: "POST",
      headers: { ...buildGithubHeaders(env), "Content-Type": "application/json" },
      body: JSON.stringify({ body: cleanBody }),
      signal: controller.signal,
    });
    const raw = (await res.json().catch(() => null)) as { html_url?: string } | null;
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 403 || res.status === 401
            ? "GITHUB_TOKEN no tiene permiso para comentar en issues."
            : `Error publicando comentario en GitHub (${res.status}).`,
      };
    }
    return { ok: true, htmlUrl: String(raw?.html_url || "") };
  } catch {
    return { ok: false, error: "Error de red comentando en GitHub." };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchGitHubIssues(
  env: AppEnv,
  rawRepo: string,
): Promise<{ ok: boolean; configured: boolean; repo: string; items: NormalizedExternalTask[]; error?: string }> {
  const repo = (rawRepo || env.GITHUB_DEFAULT_REPO || "").trim();
  if (!repo) {
    return {
      ok: true,
      configured: Boolean(env.GITHUB_TOKEN),
      repo: "",
      items: [],
      error: "Introduce un repositorio owner/repo para importar issues de GitHub.",
    };
  }
  if (!SAFE_REPO_RE.test(repo)) {
    return {
      ok: false,
      configured: Boolean(env.GITHUB_TOKEN),
      repo,
      items: [],
      error: "Formato de repositorio inválido. Usa owner/repo (ej. vaxur/vaxur-web).",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/issues?state=open&per_page=25&sort=updated`,
      { headers: buildGithubHeaders(env), signal: controller.signal },
    );
    if (!res.ok) {
      const msg =
        res.status === 404
          ? "Repositorio no encontrado o privado (configura GITHUB_TOKEN en el servidor)."
          : res.status === 401 || res.status === 403
            ? "Sin permiso o límite de GitHub alcanzado (revisa GITHUB_TOKEN)."
            : `Error de GitHub (${res.status}).`;
      return { ok: false, configured: Boolean(env.GITHUB_TOKEN), repo, items: [], error: msg };
    }

    const raw = (await res.json()) as unknown;
    const list = Array.isArray(raw) ? raw : [];
    const items: NormalizedExternalTask[] = list.slice(0, 25).map((item: Record<string, unknown>) => {
      const num = typeof item.number === "number" ? item.number : 0;
      const labels = Array.isArray(item.labels)
        ? item.labels
            .map((l) => (l && typeof l === "object" && "name" in l ? String((l as { name?: unknown }).name || "") : ""))
            .filter(Boolean)
            .slice(0, 4)
        : [];
      const isPr = Boolean(item.pull_request);
      return {
        id: `gh-${repo.replace(/[^a-zA-Z0-9_-]/g, "_")}-${num}`,
        source: "github",
        externalKey: `${isPr ? "PR" : "GH"} #${num}`,
        title: String(item.title || `Issue #${num}`).slice(0, 140),
        status: mapGithubState(item.state, labels),
        githubRepo: repo,
        githubUrl: typeof item.html_url === "string" ? item.html_url.slice(0, 320) : "",
        linearId: "",
        linearUrl: "",
        labels,
      };
    });

    return { ok: true, configured: Boolean(env.GITHUB_TOKEN), repo, items };
  } catch {
    return {
      ok: false,
      configured: Boolean(env.GITHUB_TOKEN),
      repo,
      items: [],
      error: "No se pudo conectar con la API de GitHub en este momento.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
