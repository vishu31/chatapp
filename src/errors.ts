import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFoundHandler: RequestHandler = (_request, response) => {
  response.status(404).json({ error: "Route not found" });
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: "Invalid request",
      details: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  if (isBodyParserError(error)) {
    response.status(error.status).json({
      error: error.status === 413 ? "Request body is too large" : "Invalid JSON body",
    });
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
    return;
  }

  console.error("Unhandled request error:", error);
  response.status(500).json({ error: "Internal server error" });
};

function isBodyParserError(error: unknown): error is Error & { status: 400 | 413 } {
  if (typeof error !== "object" || error === null || !("type" in error) || !("status" in error)) {
    return false;
  }
  return (
    error.type === "entity.parse.failed" && error.status === 400
  ) || (
    error.type === "entity.too.large" && error.status === 413
  );
}
