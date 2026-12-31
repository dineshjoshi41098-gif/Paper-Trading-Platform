import { SignupRequest } from "../../src/application/Dto/auth/AuthDtos";
import { CancelOrderRequest } from "../../src/application/Dto/trading/TradingDtos";
import { SignupUseCase } from "../../src/application/usecases/auth/SignupUseCase";
import { CancelOrderUseCase } from "../../src/application/usecases/trading/OrderUseCases";
import { OrderStatus } from "../../src/domain/enum/OrderStatus";
import { EmailAlreadyExistsException } from "../../src/domain/exceptions/AuthErrors";
import {
  OrderNotFoundException,
  OrderStateConflictException,
} from "../../src/domain/exceptions/TradingErrors";
import { ILoggerService } from "../../src/domain/interfaces/infrastructure/externalServices/IDatabaseService";
import {
  IAnalyticsRepository,
  IDeskMessageRepository,
} from "../../src/domain/interfaces/infrastructure/repositories/analyticsRepository";
import { IOrderRepository } from "../../src/domain/interfaces/infrastructure/repositories/orderRepository";
import { IStrategyRepository } from "../../src/domain/interfaces/infrastructure/repositories/strategyRepository";
import {
  ISessionRepository,
  IUserRepository,
} from "../../src/domain/interfaces/infrastructure/repositories/userRepository";
import { OrderBuilder, StrategyBuilder, UserBuilder } from "../helpers/builders";

function createMockLogger(): jest.Mocked<ILoggerService> {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
}

describe("CancelOrderUseCase (unit)", () => {
  it("throws OrderNotFoundException when order does not exist", async () => {
    const orderRepo: Partial<IOrderRepository> = {
      findByIdAndUser: jest.fn().mockResolvedValue(null),
    };
    const useCase = new CancelOrderUseCase(
      orderRepo as IOrderRepository,
      createMockLogger()
    );

    await expect(
      useCase.execute(new CancelOrderRequest({ userId: 1, orderId: 99 }))
    ).rejects.toThrow(OrderNotFoundException);
  });

  it("throws OrderStateConflictException when order is not WORKING", async () => {
    const filledOrder = new OrderBuilder().withStatus(OrderStatus.FILLED).build();
    const orderRepo: Partial<IOrderRepository> = {
      findByIdAndUser: jest.fn().mockResolvedValue(filledOrder),
      cancelWorkingOrder: jest.fn().mockResolvedValue(null),
    };
    const useCase = new CancelOrderUseCase(
      orderRepo as IOrderRepository,
      createMockLogger()
    );

    await expect(
      useCase.execute(new CancelOrderRequest({ userId: 1, orderId: 1 }))
    ).rejects.toThrow(OrderStateConflictException);
  });
});

describe("SignupUseCase (unit)", () => {
  it("throws EmailAlreadyExistsException when email is already registered", async () => {
    const userRepo: Partial<IUserRepository> = {
      findByEmail: jest.fn().mockResolvedValue(new UserBuilder().build()),
    };
    const useCase = new SignupUseCase(
      userRepo as IUserRepository,
      {} as ISessionRepository,
      {} as IStrategyRepository,
      {} as IDeskMessageRepository,
      {} as IAnalyticsRepository,
      createMockLogger()
    );

    await expect(
      useCase.execute(
        new SignupRequest({
          name: "Duplicate",
          email: "trader@example.com",
          password: "password123",
          visitorId: null,
        })
      )
    ).rejects.toThrow(EmailAlreadyExistsException);
  });

  it("creates user, default strategy, welcome message, and session on fresh signup", async () => {
    const createdUser = new UserBuilder().withId(7).withEmail("fresh@example.com").build();
    const userRepo: Partial<IUserRepository> = {
      findByEmail: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(createdUser),
    };
    const sessionRepo: Partial<ISessionRepository> = {
      createSession: jest.fn().mockResolvedValue(undefined),
    };
    const strategyRepo: Partial<IStrategyRepository> = {
      create: jest.fn().mockResolvedValue(new StrategyBuilder().withUserId(7).build()),
    };
    const deskMessageRepo: Partial<IDeskMessageRepository> = {
      create: jest.fn().mockResolvedValue(undefined),
    };
    const analyticsRepo: Partial<IAnalyticsRepository> = {
      trackEvent: jest.fn().mockResolvedValue(undefined),
    };

    const useCase = new SignupUseCase(
      userRepo as IUserRepository,
      sessionRepo as ISessionRepository,
      strategyRepo as IStrategyRepository,
      deskMessageRepo as IDeskMessageRepository,
      analyticsRepo as IAnalyticsRepository,
      createMockLogger()
    );

    const res = await useCase.execute(
      new SignupRequest({
        name: "Fresh Trader",
        email: "fresh@example.com",
        password: "password123",
        visitorId: "v_123",
      })
    );

    expect(res.token.length).toBeGreaterThan(10);
    expect(res.user.email).toBe("fresh@example.com");
    expect(strategyRepo.create).toHaveBeenCalledTimes(1);
    expect(deskMessageRepo.create).toHaveBeenCalledTimes(1);
    expect(sessionRepo.createSession).toHaveBeenCalledTimes(1);
  });
});

