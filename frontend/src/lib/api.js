const API_ORIGIN = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  ""
).replace(/\/+$/, "");
export const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  constructor(message, status, code, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function getStoredToken() {
  try {
    return sessionStorage.getItem("decor_access_token") || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      sessionStorage.setItem("decor_access_token", token);
    } else {
      sessionStorage.removeItem("decor_access_token");
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function buildUrl(path) {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/api/v1")) return `${API_ORIGIN}${path}`;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export async function apiFetch(path, options = {}) {
  const { body, headers: customHeaders = {}, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const token = getStoredToken();

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  };

  const response = await fetch(buildUrl(path), {
    ...rest,
    credentials: "include",
    headers,
    ...(body !== undefined
      ? { body: isFormData ? body : typeof body === "string" ? body : JSON.stringify(body) }
      : {}),
  });

  const contentType = response.headers.get("content-type") || "";
  let data = null;
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { ok: response.ok, message: text } : null;
  }

  if (!response.ok || (data && data.ok === false)) {
    const message =
      data?.error?.message ||
      (typeof data?.error === "string" ? data.error : null) ||
      data?.message ||
      `Request failed with status ${response.status}`;
    const code = data?.error?.code || "REQUEST_FAILED";
    throw new ApiError(message, response.status, code, data);
  }

  return data;
}

export const api = {
  get: (path, options) => apiFetch(path, { ...options, method: "GET" }),
  post: (path, body, options) => apiFetch(path, { ...options, method: "POST", body }),
  put: (path, body, options) => apiFetch(path, { ...options, method: "PUT", body }),
  patch: (path, body, options) => apiFetch(path, { ...options, method: "PATCH", body }),
  delete: (path, body, options) => apiFetch(path, { ...options, method: "DELETE", body }),
};

export async function requestRegistrationUploadToken() {
  const res = await api.post("/files/registration-token");
  return res?.uploadToken || "";
}

export async function uploadFile(file, options = {}) {
  const formData = new FormData();
  formData.append("file", file);
  if (typeof options.folder === "string" && options.folder.trim()) {
    formData.append("folder", options.folder.trim());
  }
  const customHeaders = { ...(options.headers || {}) };
  if (options.uploadToken) {
    customHeaders["x-upload-token"] = options.uploadToken;
  }
  const res = await api.post("/files", formData, { headers: customHeaders });
  return res.url;
}

export function resolveMediaUrl(value) {
  const raw =
    typeof value === "string"
      ? value.trim()
      : value && typeof value === "object" && typeof value.url === "string"
        ? value.url.trim()
        : "";
  if (!raw) return "";
  if (raw.startsWith("data:") || raw.startsWith("blob:")) return raw;

  // Normalize accidental localhost URLs saved in DB
  const localhostMatch = raw.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/.*)$/i);
  const normalized = localhostMatch ? localhostMatch[1] : raw;

  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  if (normalized.startsWith("/api/") || normalized.startsWith("/uploads/")) {
    return API_ORIGIN ? `${API_ORIGIN}${normalized}` : normalized;
  }
  if (normalized.startsWith("api/") || normalized.startsWith("uploads/")) {
    return API_ORIGIN ? `${API_ORIGIN}/${normalized}` : `/${normalized}`;
  }
  return normalized;
}
