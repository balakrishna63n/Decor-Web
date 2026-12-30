export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function sendError(res, status, code, message) {
  return res.status(status).json({
    ok: false,
    error: {
      code,
      message,
    },
  });
}

export function notFoundHandler(req, res) {
  return sendError(res, 404, "NOT_FOUND", `Route not found: ${req.method} ${req.originalUrl}`);
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message);
  }

  if (err?.code === "LIMIT_FILE_SIZE") {
    return sendError(res, 413, "FILE_TOO_LARGE", "Uploaded file exceeds maximum allowed size.");
  }

  if (err?.type === "entity.parse.failed") {
    return sendError(res, 400, "INVALID_JSON", "Malformed JSON request body.");
  }

  if (err?.code === 11000) {
    const keyField = Object.keys(err.keyPattern || {})[0] || "";
    if (keyField === "email") {
      return sendError(
        res,
        409,
        "EMAIL_EXISTS",
        "An account with this email is already registered."
      );
    }
    return sendError(res, 409, "CONFLICT", "A record with this unique value already exists.");
  }

  console.error("[ERROR]", err);
  const message =
    process.env.NODE_ENV === "production"
      ? "An unexpected server error occurred."
      : err?.message || "Internal server error.";

  return sendError(res, 500, "INTERNAL_ERROR", message);
}

export function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parsePagination(query, defaultLimit = 50, maxLimit = 200) {
  const pageRaw = Number(query.page);
  const limitRaw = Number(query.limit);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 1
      ? Math.min(Math.floor(limitRaw), maxLimit)
      : defaultLimit;
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
