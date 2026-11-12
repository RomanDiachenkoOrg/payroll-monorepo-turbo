import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const app = buildApp();

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe("API", () => {
  it("reports health", async () => {
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe("ok");
  });

  it("validates the login payload", async () => {
    const res = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "not-an-email", password: "" } });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.fieldErrors.email).toBeDefined();
    expect(body.fieldErrors.password).toBeDefined();
  });

  it("requires a token for protected routes", async () => {
    const res = await app.inject({ method: "GET", url: "/api/employees" });
    expect(res.statusCode).toBe(401);
  });

  it("rejects an invalid token", async () => {
    const res = await app.inject({ method: "GET", url: "/api/payslips/mine", headers: { authorization: "Bearer nope" } });
    expect(res.statusCode).toBe(401);
  });
});
