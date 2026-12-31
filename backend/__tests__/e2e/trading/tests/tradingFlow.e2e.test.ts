import request from "supertest";

import { createTestAppHarness, TestAppHarness } from "../../../helpers/testDb";

describe("Trading E2E Flow (signup -> strategies -> chain -> payoff -> basket -> square-off -> trade-log -> csv)", () => {
  let harness: TestAppHarness;

  beforeAll(async () => {
    harness = await createTestAppHarness();
  });

  beforeEach(async () => {
    await harness.cleanupTables();
  });

  afterAll(async () => {
    await harness.teardown();
  });

  it("executes full paper trading lifecycle with PostgreSQL persistence", async () => {
    const agent = request.agent(harness.app);

    // 1. Signup fresh user -> ₹10L capital
    const signupRes = await agent.post("/api/auth/signup").send({
      name: "Tester One",
      email: "tester1@example.com",
      password: "secret123",
      visitor_id: "v_test_1",
    });
    expect(signupRes.status).toBe(200);
    expect(signupRes.body.user.role).toBe("trader");

    // 2. Fetch strategies
    const stratsRes = await agent.get("/api/strategies");
    expect(stratsRes.status).toBe(200);
    const strategies = stratsRes.body.strategies;
    expect(strategies).toHaveLength(1);
    expect(strategies[0].initial_capital).toBe(1_000_000);
    expect(strategies[0].open_legs_count).toBe(0);
    const sid = strategies[0].id as number;

    // Fresh signup starts at 0 trades
    const tl0 = await agent.get(`/api/trade-log?strategy_id=${sid}`);
    expect(tl0.status).toBe(200);
    expect(tl0.body.kpis.closed_trips).toBe(0);
    expect(tl0.body.orders).toHaveLength(0);

    // 3. Fetch option chain (ATM +/- 20 -> 41 strikes)
    const chainRes = await agent.get("/api/market/chain?underlying=NIFTY");
    expect(chainRes.status).toBe(200);
    expect(chainRes.body.rows).toHaveLength(41);
    const exp = chainRes.body.selected_expiry as string;
    const atmStrike = chainRes.body.rows[20].strike as number;

    // 4. Compute projected payoff with T+0 & T+1 + PoP
    const payoffRes = await agent.post("/api/market/payoff").send({
      underlying: "NIFTY",
      strategy_id: sid,
      target_spot: Number(chainRes.body.spot) + 300,
      days_forward: 1.0,
      legs: [
        {
          underlying: "NIFTY",
          expiry: exp,
          strike: atmStrike,
          option_type: "CE",
          side: "BUY",
          lots: 1,
        },
      ],
    });
    expect(payoffRes.status).toBe(200);
    expect(payoffRes.body.scenario.t1_pnl).toBeDefined();
    expect(payoffRes.body.pop_pct).toBeDefined();

    // 5. Execute Bull Call Spread basket
    const orderRes = await agent.post(`/api/strategies/${sid}/orders`).send({
      legs: [
        {
          underlying: "NIFTY",
          expiry: exp,
          strike: atmStrike,
          option_type: "CE",
          side: "BUY",
          lots: 1,
          order_type: "MARKET",
        },
        {
          underlying: "NIFTY",
          expiry: exp,
          strike: atmStrike + 150,
          option_type: "CE",
          side: "SELL",
          lots: 1,
          order_type: "MARKET",
        },
      ],
    });
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.orders).toHaveLength(2);
    expect(orderRes.body.strategy.open_legs_count).toBe(2);

    // 6. Square off entire strategy book
    const sqRes = await agent.post("/api/positions/square-off").send({
      strategy_id: sid,
    });
    expect(sqRes.status).toBe(200);
    expect(sqRes.body.strategy.open_legs_count).toBe(0);

    // 7. Trade log & CSV export
    const tlRes = await agent.get(`/api/trade-log?strategy_id=${sid}`);
    expect(tlRes.status).toBe(200);
    expect(tlRes.body.kpis.closed_trips).toBe(2);
    expect(tlRes.body.charges_breakdown.filled_count).toBe(4);

    const csvRes = await agent.get(`/api/trade-log/csv?strategy_id=${sid}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
  });
});

