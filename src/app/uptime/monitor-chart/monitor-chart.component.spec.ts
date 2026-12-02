import type {} from "@angular/localize/init";
import { describe, it, expect } from "vitest";
import { TestBed } from "@angular/core/testing";
import { MonitorChartComponent } from "./monitor-chart.component";
import { DownReason } from "../uptime.interfaces";

describe("MonitorChartComponent.downReasonText", () => {
  const chart = TestBed.runInInjectionContext(() => new MonitorChartComponent());
  const check = (reason: number | null, reasonDetail?: string | null) => ({
    startCheck: "2026-12-02T00:00:00Z",
    isUp: false,
    reason,
    reasonDetail,
  });

  it("appends the server's detail to the reason label", () => {
    expect(
      chart.downReasonText(
        check(DownReason.STATUS, "Received HTTP 503, expected 200"),
      ),
    ).toBe("Wrong status code: Received HTTP 503, expected 200");
  });

  it("shows only the label without a detail", () => {
    expect(chart.downReasonText(check(DownReason.TIMEOUT))).toBe("Timeout");
    expect(chart.downReasonText(check(DownReason.TIMEOUT, null))).toBe(
      "Timeout",
    );
  });

  it("falls back to the localized Down for unknown and heartbeat checks", () => {
    expect(chart.downReasonText(check(DownReason.UNKNOWN))).toBe(chart.downText);
    expect(
      chart.downReasonText(
        check(null, "No heartbeat received in the last 60 seconds"),
      ),
    ).toBe(`${chart.downText}: No heartbeat received in the last 60 seconds`);
  });
});
