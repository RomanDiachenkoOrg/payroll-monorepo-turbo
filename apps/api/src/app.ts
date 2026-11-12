import cors from "@fastify/cors";
import Fastify from "fastify";
import { errorHandler } from "./lib/errors";
import authPlugin from "./plugins/auth";
import auditRoutes from "./routes/audit";
import authRoutes from "./routes/auth";
import dashboardRoutes from "./routes/dashboard";
import departmentRoutes from "./routes/departments";
import employeeRoutes from "./routes/employees";
import meRoutes from "./routes/me";
import payRunRoutes from "./routes/payruns";
import payslipRoutes from "./routes/payslips";
import reportRoutes from "./routes/reports";
import settingsRoutes from "./routes/settings";
import timesheetRoutes from "./routes/timesheets";
import userRoutes from "./routes/users";

export interface BuildOptions {
  logger?: boolean;
}

export function buildApp(opts: BuildOptions = {}) {
  const app = Fastify({ logger: opts.logger ?? false });

  app.register(cors, {
    origin: (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:5173").split(","),
    credentials: true,
  });
  app.register(authPlugin);
  app.setErrorHandler(errorHandler);

  app.get("/api/health", async () => ({ status: "ok", time: new Date().toISOString() }));

  app.register(authRoutes, { prefix: "/api/auth" });
  app.register(meRoutes, { prefix: "/api/me" });
  app.register(dashboardRoutes, { prefix: "/api/dashboard" });
  app.register(departmentRoutes, { prefix: "/api/departments" });
  app.register(employeeRoutes, { prefix: "/api/employees" });
  app.register(timesheetRoutes, { prefix: "/api/timesheets" });
  app.register(payRunRoutes, { prefix: "/api/payruns" });
  app.register(payslipRoutes, { prefix: "/api/payslips" });
  app.register(reportRoutes, { prefix: "/api/reports" });
  app.register(settingsRoutes, { prefix: "/api/settings" });
  app.register(userRoutes, { prefix: "/api/users" });
  app.register(auditRoutes, { prefix: "/api/audit" });

  return app;
}
