/** HTTP-friendly error with status code for Express handlers. */
export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export class ValidationError extends AppError {
  constructor(message, details) {
    super(400, message);
    this.name = "ValidationError";
    this.details = details;
  }
}
