
import { describe, expect, it, vi } from "vitest";

// These tests verify request parsing and origin checking.
// They do not require Prisma or a database connection.
vi.mock("@/lib/auth/internal-session", () => ({
  validateInternalSession: vi.fn(),
}));

import { cookieValue, isSameOriginRequest } from "./request";

describe("request security helpers", () => {
  it("reads only the exact OE_AUTH cookie name", () => {
    const req = new Request("https://opinion-elite.com/", {
      headers: {
        cookie: "XOE_AUTH=oops; OE_AUTH=real%20value",
      },
    });

    expect(cookieValue(req, "OE_AUTH")).toBe("real value");
  });

  it("allows matching origin and refuses missing or foreign origin", () => {
    const u = "https://opinion-elite.com/api/login";

    expect(
      isSameOriginRequest(
        new Request(u, {
          headers: { origin: "https://opinion-elite.com" },
        })
      )
    ).toBe(true);

    expect(isSameOriginRequest(new Request(u))).toBe(false);

    expect(
      isSameOriginRequest(
        new Request(u, {
          headers: { origin: "https://attacker.example" },
        })
      )
    ).toBe(false);
  });
});
