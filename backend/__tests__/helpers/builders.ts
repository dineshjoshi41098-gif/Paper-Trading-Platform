import { User } from "../../src/domain/entities/auth/User";
import { Order } from "../../src/domain/entities/trading/Order";
import { Strategy } from "../../src/domain/entities/trading/Strategy";
import { OptionType } from "../../src/domain/enum/OptionType";
import { OrderSide } from "../../src/domain/enum/OrderSide";
import { OrderStatus } from "../../src/domain/enum/OrderStatus";
import { OrderType } from "../../src/domain/enum/OrderType";
import { ProductMode } from "../../src/domain/enum/ProductMode";
import { UnderlyingSymbol } from "../../src/domain/enum/UnderlyingSymbol";
import { UserRole } from "../../src/domain/enum/UserRole";
import { DEFAULT_INITIAL_CAPITAL } from "../../src/shared/constants/platformRates";
import { hashPassword } from "../../src/shared/utils/crypto";
import { formatIstTimestamp } from "../../src/shared/utils/time";

export class UserBuilder {
  private id = 1;
  private email = "trader@example.com";
  private name = "Test Trader";
  private role = UserRole.TRADER;
  private passwordHash = hashPassword("secret123");

  withId(id: number): this {
    this.id = id;
    return this;
  }

  withEmail(email: string): this {
    this.email = email;
    return this;
  }

  asAdmin(): this {
    this.role = UserRole.ADMIN;
    return this;
  }

  build(): User {
    return new User({
      id: this.id,
      email: this.email,
      name: this.name,
      passwordHash: this.passwordHash,
      role: this.role,
      createdAtIst: formatIstTimestamp(),
      createdAt: new Date(),
    });
  }
}

export class StrategyBuilder {
  private id = 1;
  private userId = 1;
  private name = "First strategy";
  private slug = "test-first-strategy";
  private productMode = ProductMode.POSITIONAL;
  private initialCapital = DEFAULT_INITIAL_CAPITAL;

  withId(id: number): this {
    this.id = id;
    return this;
  }

  withUserId(userId: number): this {
    this.userId = userId;
    return this;
  }

  build(): Strategy {
    return new Strategy({
      id: this.id,
      userId: this.userId,
      name: this.name,
      slug: this.slug,
      productMode: this.productMode,
      initialCapital: this.initialCapital,
      createdAtIst: formatIstTimestamp(),
      createdAt: new Date(),
    });
  }
}

export class OrderBuilder {
  private id = 1;
  private strategyId = 1;
  private userId = 1;
  private status = OrderStatus.WORKING;
  private side = OrderSide.BUY;
  private limitPrice: number | null = 120;

  withId(id: number): this {
    this.id = id;
    return this;
  }

  withStatus(status: OrderStatus): this {
    this.status = status;
    return this;
  }

  build(): Order {
    return new Order({
      id: this.id,
      strategyId: this.strategyId,
      userId: this.userId,
      symbol: "NIFTY26123125500CE",
      underlying: UnderlyingSymbol.NIFTY,
      expiry: "2026-12-31",
      strike: 25500,
      optionType: OptionType.CE,
      side: this.side,
      qty: 65,
      lots: 1,
      orderType: OrderType.LIMIT,
      limitPrice: this.limitPrice,
      restUntilFilled: true,
      slPrice: null,
      targetPrice: null,
      ocoGroupId: null,
      ocoRole: null,
      parentOrderId: null,
      fillPrice: null,
      chargesJson: Order.emptyCharges(),
      totalCharges: 0,
      status: this.status,
      rejectReason: "",
      placedAtIst: formatIstTimestamp(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
}

