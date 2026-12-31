import request from "supertest";

import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
} from "../../../../src/shared/constants/platformRates";
import { createTestAppHarness, TestAppHarness } from "../../../helpers/testDb";

describe("Admin Analytics E2E Flow", () => {
  let harness: TestAppHarness;

  beforeAll(async () => {
    harness = await createTestAppHarness();
  });

  beforeEach(async () => {
    await harness.cleanupTables();
    await harness.seedDefaults();
  });

  afterAll(async () => {
    await harness.teardown();
  });

  it("tracks events, blocks traders from admin analytics, and allows admin access", async () => {
    const agent = request.agent(harness.app);

    const t1 = await agent.post("/api/track").send({
      visitor_id: "v_guest_99",
      event_name: "page_visit",
      page: "boot",
    });
    expect(t1.status).toBe(200);

    const signupRes = await agent.post("/api/auth/signup").send({
      name: "WhatsApp User",
      email: "wa@example.com",
      password: "password123",
      visitor_id: "v_guest_99",
    });
    expect(signupRes.status).toBe(200);

    const blocked = await agent.get("/api/admin/analytics");
    expect(blocked.status).toBe(403);

    await agent.post("/api/auth/logout");

    const adminEmail = process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
    const adminLogin = await agent.post("/api/auth/login").send({
      email: adminEmail,
      password: adminPassword,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe("admin");

    const analytics = await agent.get("/api/admin/analytics");
    expect(analytics.status).toBe(200);
    expect(analytics.body.summary.total_visitors).toBeGreaterThanOrEqual(1);
    expect(analytics.body.summary.total_signups).toBeGreaterThanOrEqual(2);
    expect(
      analytics.body.top_events.some(
        (ev: { event_name: string }) => ev.event_name === "signup_completed"
      )
    ).toBe(true);
  });
});

