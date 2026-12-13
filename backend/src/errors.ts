import type { ErrorRequestHandler } from "express";

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const sendApiError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error.type === "entity.too.large") {
    response.status(413).json({ error: { code: "BODY_TOO_LARGE", message: "Request body is too large." } });
    return;
  }
  if (error.type === "entity.parse.failed" || error instanceof URIError) {
    response.status(400).json({ error: { code: "INVALID_INPUT", message: "Check the request format." } });
    return;
  }
  console.error("API error", error instanceof Error ? error.name : typeof error);
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } });
};
