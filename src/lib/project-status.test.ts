import { describe, expect, it } from "vitest";
import { PROJECT_STATUSES, STATUS_LABEL, isProjectStatus, statusLabel, vendorStatus } from "./project-status";

describe("project statuses", () => {
  it("has the 7 statuses in order with labels", () => {
    expect(PROJECT_STATUSES.join()).toBe("BID,BOOKED,ACTIVE,PAUSED,INACTIVE,CLOSED,INVOICED");
    expect(STATUS_LABEL.BOOKED).toBe("Booked");
    expect(statusLabel("PAUSED")).toBe("Paused");
    expect(isProjectStatus("LIVE")).toBe(false);
  });
  it("tells API vendors live / paused / closed", () => {
    expect(vendorStatus("ACTIVE")).toBe("LIVE");
    expect(vendorStatus("PAUSED")).toBe("PAUSED");
    expect(vendorStatus("BOOKED")).toBe("PAUSED");
    expect(vendorStatus("INVOICED")).toBe("CLOSED");
  });
});
