import { DomainException, ErrorCategory } from "./DomainException";

export class UnsupportedUnderlyingException extends DomainException {
  readonly code = "UNSUPPORTED_UNDERLYING";
  readonly category: ErrorCategory = "VALIDATION";

  constructor(underlying: string) {
    super(`Unsupported underlying ${underlying}`);
  }
}

