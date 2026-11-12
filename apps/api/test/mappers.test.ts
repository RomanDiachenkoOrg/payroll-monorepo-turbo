import { describe, expect, it } from "vitest";
import { toTimesheetDto } from "../src/lib/mappers";
import { isMonday } from "../src/lib/params";

describe("toTimesheetDto", () => {
  it("places entries on the right weekday and totals them", () => {
    const now = new Date("2026-03-02T10:00:00Z");
    const dto = toTimesheetDto({
      id: 1,
      employeeId: 2,
      weekStart: "2026-03-02",
      status: "DRAFT",
      notes: null,
      rejectReason: null,
      submittedAt: null,
      decidedAt: null,
      decidedById: null,
      createdAt: now,
      updatedAt: now,
      entries: [
        { id: 1, timesheetId: 1, dayIndex: 0, hours: 8 },
        { id: 2, timesheetId: 1, dayIndex: 4, hours: 6.5 },
      ],
      employee: {
        id: 2,
        firstName: "Ada",
        lastName: "Byron",
        email: "ada@example.com",
        phone: null,
        address: null,
        title: "Engineer",
        departmentId: 1,
        payType: "HOURLY",
        annualSalary: null,
        hourlyRate: 30,
        pensionOptIn: false,
        hireDate: "2024-01-01",
        status: "ACTIVE",
        createdAt: now,
        updatedAt: now,
        department: { id: 1, name: "Engineering", code: "ENG", managerName: null, createdAt: now },
      },
      decidedBy: null,
    });
    expect(dto.hours).toEqual([8, 0, 0, 0, 6.5, 0, 0]);
    expect(dto.totalHours).toBe(14.5);
    expect(dto.employeeName).toBe("Ada Byron");
  });
});

describe("isMonday", () => {
  it("detects mondays", () => {
    expect(isMonday("2026-03-02")).toBe(true);
    expect(isMonday("2026-03-03")).toBe(false);
  });
});
