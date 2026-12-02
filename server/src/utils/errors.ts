export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, code = 'BAD_REQUEST') {
    super(message, 400, code);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authorization required.', code = 'UNAUTHORIZED') {
    super(message, 401, code);
  }
}

export class NotFoundError extends AppError {
  constructor(
    message = 'This share link is invalid or no longer available.',
    code = 'SHARE_NOT_FOUND'
  ) {
    super(message, 404, code);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = 'CONFLICT') {
    super(message, 409, code);
  }
}

export class GoneError extends AppError {
  constructor(message: string, code: 'SHARE_EXPIRED' | 'DOWNLOAD_LIMIT_REACHED' | 'SHARE_REVOKED') {
    super(message, 410, code);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(
    message = 'Storage or database service is temporarily unavailable.',
    code = 'SERVICE_UNAVAILABLE'
  ) {
    super(message, 503, code);
  }
}
