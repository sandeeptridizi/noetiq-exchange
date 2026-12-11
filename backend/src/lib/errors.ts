export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Per-field messages, keyed by request body path. */
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) =>
  new ApiError(400, "BAD_REQUEST", message, fields);
export const unauthorized = (message = "Please log in again.") => new ApiError(401, "UNAUTHORIZED", message);
export const forbidden = (message: string) => new ApiError(403, "FORBIDDEN", message);
export const notFound = (what: string) => new ApiError(404, "NOT_FOUND", `${what} not found.`);
export const conflict = (message: string, fields?: Record<string, string>) =>
  new ApiError(409, "CONFLICT", message, fields);
