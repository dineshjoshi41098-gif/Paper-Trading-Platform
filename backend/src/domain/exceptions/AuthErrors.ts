import { DomainException, ErrorCategory } from "./DomainException";

export class InvalidEmailException extends DomainException {
  readonly code = "INVALID_EMAIL";
  readonly category: ErrorCategory = "VALIDATION";

  constructor(message: string = "Please enter a valid email address") {
    super(message);
  }
}

export class EmailAlreadyExistsException extends DomainException {
  readonly code = "EMAIL_ALREADY_EXISTS";
  readonly category: ErrorCategory = "CONFLICT";

  constructor(message: string = "An account with this email already exists") {
    super(message);
  }
}

export class InvalidCredentialsException extends DomainException {
  readonly code = "INVALID_CREDENTIALS";
  readonly category: ErrorCategory = "UNAUTHORIZED";

  constructor(message: string = "Invalid email or password") {
    super(message);
  }
}

export class AuthenticationRequiredException extends DomainException {
  readonly code = "AUTHENTICATION_REQUIRED";
  readonly category: ErrorCategory = "UNAUTHORIZED";

  constructor(message: string = "Authentication required") {
    super(message);
  }
}

export class AdminAccessRequiredException extends DomainException {
  readonly code = "ADMIN_ACCESS_REQUIRED";
  readonly category: ErrorCategory = "FORBIDDEN";

  constructor(message: string = "Admin access required") {
    super(message);
  }
}

export class DemoAccountUnavailableException extends DomainException {
  readonly code = "DEMO_ACCOUNT_UNAVAILABLE";
  readonly category: ErrorCategory = "NOT_FOUND";

  constructor(message: string = "Demo account unavailable") {
    super(message);
  }
}

export class IncorrectPasswordException extends DomainException {
  readonly code = "INCORRECT_PASSWORD";
  readonly category: ErrorCategory = "VALIDATION";

  constructor(message: string = "Current password is incorrect") {
    super(message);
  }
}

