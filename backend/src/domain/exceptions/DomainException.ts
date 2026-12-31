export type ErrorCategory =
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "CONFLICT"
  | "VALIDATION"
  | "LOCKED";

export abstract class DomainException extends Error {
  abstract readonly code: string;
  abstract readonly category: ErrorCategory;

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

