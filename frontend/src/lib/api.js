export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080/api";
export const WS_BASE_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:8080";

const SESSION_TOKEN_KEY = "devsync_session_token";

export function getSessionToken() {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token) {
  try {
    if (token) {
      localStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(message, status, code, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(path, { method = "GET", body, token } = {}) {
  const authToken = token !== undefined ? token : getSessionToken();
  const headers = {
    "Content-Type": "application/json",
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      data.message || `Request failed (${response.status})`,
      response.status,
      data.error || "API_ERROR",
      data
    );
  }
  return data;
}

export const authApi = {
  checkUsername(username, excludeEmail = "") {
    const params = new URLSearchParams({ username });
    if (excludeEmail) params.set("excludeEmail", excludeEmail);
    return apiRequest(`/auth/check-username?${params.toString()}`);
  },
  signup(payload) {
    return apiRequest("/auth/signup", { method: "POST", body: payload });
  },
  login(identifier, password) {
    return apiRequest("/auth/login", {
      method: "POST",
      body: { identifier, password },
    });
  },
  googleAuth(payload) {
    return apiRequest("/auth/google", { method: "POST", body: payload });
  },
  googleOnboarding(payload) {
    return apiRequest("/auth/google/onboarding", {
      method: "POST",
      body: payload,
    });
  },
  getMe() {
    return apiRequest("/auth/me");
  },
  updateMe(payload) {
    return apiRequest("/auth/me", { method: "PATCH", body: payload });
  },
  logout() {
    return apiRequest("/auth/logout", { method: "POST" });
  },
};

export const projectsApi = {
  list() {
    return apiRequest("/projects");
  },
  create(payload) {
    return apiRequest("/projects", { method: "POST", body: payload });
  },
  get(projectId) {
    return apiRequest(`/projects/${projectId}`);
  },
  update(projectId, payload) {
    return apiRequest(`/projects/${projectId}`, { method: "PATCH", body: payload });
  },
  remove(projectId) {
    return apiRequest(`/projects/${projectId}`, { method: "DELETE" });
  },
  updateMemberRole(projectId, memberId, payload) {
    return apiRequest(`/projects/${projectId}/members/${memberId}`, {
      method: "PATCH",
      body: payload,
    });
  },
  invite(projectId, payload) {
    return apiRequest(`/projects/${projectId}/invitations`, {
      method: "POST",
      body: payload,
    });
  },
  requestJoin(projectId, payload = {}) {
    return apiRequest(`/projects/${projectId}/join-requests`, {
      method: "POST",
      body: payload,
    });
  },
};

export const invitationsApi = {
  list() {
    return apiRequest("/invitations");
  },
  respond(invitationId, action, role) {
    return apiRequest(`/invitations/${invitationId}/respond`, {
      method: "POST",
      body: { action, role },
    });
  },
};

export const filesApi = {
  list(projectId) {
    return apiRequest(`/projects/${projectId}/files`);
  },
  create(projectId, payload) {
    return apiRequest(`/projects/${projectId}/files`, {
      method: "POST",
      body: payload,
    });
  },
  updateByPath(projectId, payload) {
    return apiRequest(`/projects/${projectId}/files`, {
      method: "PUT",
      body: payload,
    });
  },
  deleteByPath(projectId, filePath) {
    const params = new URLSearchParams({ filePath });
    return apiRequest(`/projects/${projectId}/files?${params.toString()}`, {
      method: "DELETE",
    });
  },
};

export const telemetryApi = {
  listIntentLogs(projectId, limit = 100) {
    return apiRequest(`/projects/${projectId}/intent-logs?limit=${limit}`);
  },
  logIntent(projectId, payload) {
    return apiRequest(`/projects/${projectId}/intent-logs`, {
      method: "POST",
      body: payload,
    });
  },
  listExecutions(projectId, limit = 50) {
    return apiRequest(`/projects/${projectId}/executions?limit=${limit}`);
  },
  recordExecution(projectId, payload) {
    return apiRequest(`/projects/${projectId}/executions`, {
      method: "POST",
      body: payload,
    });
  },
};
