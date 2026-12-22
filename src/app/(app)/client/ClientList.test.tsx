import React from "react";
import {
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
  act,
} from "@testing-library/react";

import ClientList from "./ClientList";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
}));

vi.mock("@/data/countries", () => ({
  COUNTRIES: [
    { code: "IN", name: "India" },
    { code: "US", name: "United States" },
  ],
}));

const clients = [
  {
    id: "client-1",
    code: "C1001",
    name: "Demo Client",
    countryCode: "IN",
  },
  {
    id: "client-2",
    code: "C1002",
    name: "Test Client",
    countryCode: "US",
  },
];

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function listResponse(
  items = clients,
  total = items.length
) {
  return jsonResponse({
    items,
    total,
    active: total,
    inactive: 0,
  });
}

describe("OE-PERF-05 Client List UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => listResponse())
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads clients using the optimized API", async () => {
    render(<ClientList />);

    expect(
      await screen.findByText("Demo Client")
    ).toBeTruthy();

    expect(screen.getByText("Test Client")).toBeTruthy();
    expect(screen.getByText("Total-2")).toBeTruthy();

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        "/api/client?view=list"
      ),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      })
    );
  });

  it("preserves Client Edit navigation", async () => {
    render(<ClientList />);

    await screen.findByText("Demo Client");

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    fireEvent.click(editButtons[0]);

    expect(mocks.push).toHaveBeenCalledWith(
      "/client/editclient/client-1"
    );
  });

  it("shows an error and Retry button when loading fails", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ error: "Server unavailable" }, 500)
    );

    render(<ClientList />);

    expect(
      await screen.findByRole("alert")
    ).toHaveProperty(
      "textContent",
      "Error: Request failed (500)"
    );

    expect(
      screen.getByRole("button", { name: "Retry" })
    ).toBeTruthy();
  });

  it("retries successfully after an API failure", async () => {
    let attempts = 0;

    vi.mocked(fetch).mockImplementation(async () => {
      attempts++;

      if (attempts === 1) {
        return jsonResponse(
          { error: "Temporary failure" },
          500
        );
      }

      return listResponse();
    });

    render(<ClientList />);

    const retryButton = await screen.findByRole(
      "button",
      { name: "Retry" }
    );

    fireEvent.click(retryButton);

    expect(
      await screen.findByText("Demo Client")
    ).toBeTruthy();

    expect(attempts).toBe(2);

    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: "Retry",
        })
      ).toBeNull();
    });
  });

  it("corrects an out-of-range page using the API total", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockImplementation(async (input) => {
      const url = new URL(
        String(input),
        "http://localhost:3000"
      );

      const page = Number(
        url.searchParams.get("page") || "1"
      );

      if (page === 2) {
        return listResponse([], 5);
      }

      return listResponse(clients, 15);
    });

    render(<ClientList />);

    await screen.findByText("Demo Client");

    fireEvent.click(
      screen.getByRole("button", { name: "2" })
    );

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("page=2")
        )
      ).toBe(true);
    });

    await waitFor(() => {
      const pageOneRequests =
        fetchMock.mock.calls.filter(([url]) =>
          String(url).includes("page=1")
        );

      expect(pageOneRequests.length).toBeGreaterThanOrEqual(2);
    });

    expect(
      await screen.findByText("Demo Client")
    ).toBeTruthy();
  });

  it("ignores an older response after a newer search completes", async () => {
    const fetchMock = vi.mocked(fetch);

    let resolveOldRequest:
      | ((response: Response) => void)
      | undefined;

    fetchMock.mockImplementation(async (input) => {
      const url = new URL(
        String(input),
        "http://localhost:3000"
      );

      const q = url.searchParams.get("q");

      if (q === "C1001") {
        return new Promise<Response>((resolve) => {
          resolveOldRequest = resolve;
        });
      }

      if (q === "C1002") {
        return listResponse([clients[1]], 1);
      }

      return listResponse();
    });

    render(<ClientList />);

    await screen.findByText("Demo Client");

    const searchInput =
      screen.getByPlaceholderText("Search...");

    fireEvent.change(searchInput, {
      target: { value: "C1001" },
    });

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("q=C1001")
        )
      ).toBe(true);
    });

    fireEvent.change(searchInput, {
      target: { value: "C1002" },
    });

    expect(
      await screen.findByText("Test Client")
    ).toBeTruthy();

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("q=C1002")
        )
      ).toBe(true);
    });

    await act(async () => {
      resolveOldRequest?.(
        listResponse([clients[0]], 1)
      );
    });

    expect(screen.getByText("Test Client")).toBeTruthy();

    expect(
      screen.queryByText("Demo Client")
    ).toBeNull();
  });
});
