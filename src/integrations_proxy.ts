// Secure server-side proxy for GitHub REST API and Linear GraphQL API.
// Keeps GITHUB_TOKEN and LINEAR_API_KEY strictly on the server (never exposed to browser).

import type { AppEnv } from "./env_types";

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

const SAFE_REPO_RE = /^[a-zA-Z0-9_.-]{1,64}\/[a-zA-Z0-9_.-]{1,100}$/;
const SAFE_TEAM_RE = /^[a-zA-Z0-9_-]{1,32}$/;

function mapGithubState(state: unknown, labels: string[]): "todo" | "in_progress" | "done" {
  if (state === "closed") return "done";
  const lower = labels.map((l) => l.toLowerCase());
  if (lower.some((l) => l.includes("progress") || l.includes("wip") || l.includes("doing"))) {
    return "in_progress";
  }
  return "todo";
}

function mapLinearStateType(stateType: unknown): "todo" | "in_progress" | "done" {
  const s = String(stateType || "").toLowerCase();
  if (s === "completed" || s === "canceled") return "done";
  if (s === "started") return "in_progress";
  return "todo";
}

export function getIntegrationsStatus(env: AppEnv) {
  return {
    githubConfigured: Boolean(env.GITHUB_TOKEN),
    linearConfigured: Boolean(env.LINEAR_API_KEY),
    defaultRepo: env.GITHUB_DEFAULT_REPO || "",
  };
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

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "VAXUR-LAND-Campus/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/issues?state=open&per_page=25&sort=updated`,
      { headers, signal: controller.signal },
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

export async function fetchLinearIssues(
  env: AppEnv,
  rawTeam = "",
): Promise<{ ok: boolean; configured: boolean; items: NormalizedExternalTask[]; error?: string }> {
  if (!env.LINEAR_API_KEY) {
    return {
      ok: true,
      configured: false,
      items: [],
      error: "LINEAR_API_KEY no configurada en el servidor — usa tareas de Firestore o añade la clave.",
    };
  }

  const teamKey = rawTeam.trim();
  if (teamKey && !SAFE_TEAM_RE.test(teamKey)) {
    return {
      ok: false,
      configured: true,
      items: [],
      error: "Clave de equipo Linear inválida.",
    };
  }

  const query = teamKey
    ? `query IssuesByTeam($teamKey: String!) {
        issues(first: 25, filter: { team: { key: { eq: $teamKey } }, state: { type: { nin: ["completed", "canceled"] } } }) {
          nodes { id identifier title url state { name type } labels { nodes { name } } }
        }
      }`
    : `query ActiveIssues {
        issues(first: 25, filter: { state: { type: { nin: ["completed", "canceled"] } } }) {
          nodes { id identifier title url state { name type } labels { nodes { name } } }
        }
      }`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: env.LINEAR_API_KEY,
      },
      body: JSON.stringify({
        query,
        variables: teamKey ? { teamKey } : undefined,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        items: [],
        error: `Error al consultar Linear (${res.status}).`,
      };
    }

    const json = (await res.json()) as {
      data?: { issues?: { nodes?: Array<Record<string, unknown>> } };
      errors?: Array<{ message?: string }>;
    };
    if (json.errors && json.errors.length > 0) {
      return {
        ok: false,
        configured: true,
        items: [],
        error: json.errors[0]?.message || "Linear rechazó la consulta.",
      };
    }

    const nodes = json.data?.issues?.nodes || [];
    const items: NormalizedExternalTask[] = nodes.slice(0, 25).map((n) => {
      const identifier = String(n.identifier || "LIN").slice(0, 48);
      const stateObj = (n.state && typeof n.state === "object" ? n.state : {}) as {
        type?: unknown;
      };
      const labelNodes =
        n.labels && typeof n.labels === "object" && "nodes" in n.labels && Array.isArray((n.labels as { nodes?: unknown }).nodes)
          ? ((n.labels as { nodes: Array<{ name?: unknown }> }).nodes)
          : [];
      return {
        id: `lin-${String(n.id || identifier).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64)}`,
        source: "linear",
        externalKey: identifier,
        title: String(n.title || identifier).slice(0, 140),
        status: mapLinearStateType(stateObj.type),
        githubRepo: "",
        githubUrl: "",
        linearId: identifier,
        linearUrl: typeof n.url === "string" ? n.url.slice(0, 320) : "",
        labels: labelNodes.map((l) => String(l?.name || "")).filter(Boolean).slice(0, 4),
      };
    });

    return { ok: true, configured: true, items };
  } catch {
    return {
      ok: false,
      configured: true,
      items: [],
      error: "No se pudo conectar con la API de Linear en este momento.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
