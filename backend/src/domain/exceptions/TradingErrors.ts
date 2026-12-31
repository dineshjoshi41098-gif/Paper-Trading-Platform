import { DomainException, ErrorCategory } from "./DomainException";

export class StrategyNotFoundException extends DomainException {
  readonly code = "STRATEGY_NOT_FOUND";
  readonly category: ErrorCategory = "NOT_FOUND";

  constructor(message: string = "Strategy not found") {
    super(message);
  }
}

export class OrderNotFoundException extends DomainException {
  readonly code = "ORDER_NOT_FOUND";
  readonly category: ErrorCategory = "NOT_FOUND";

  constructor(message: string = "Order not found") {
    super(message);
  }
}

export class OrderStateConflictException extends DomainException {
  readonly code = "ORDER_STATE_CONFLICT";
  readonly category: ErrorCategory = "CONFLICT";

  constructor(message: string = "Only working orders can be cancelled") {
    super(message);
  }
}

export class PositionNotFoundException extends DomainException {
  readonly code = "POSITION_NOT_FOUND";
  readonly category: ErrorCategory = "NOT_FOUND";

  constructor(message: string = "No matching open position to close") {
    super(message);
  }
}

export class OrderRejectedException extends DomainException {
  readonly code = "ORDER_REJECTED";
  readonly category: ErrorCategory = "VALIDATION";

  constructor(message: string) {
    super(message);
  }
}

