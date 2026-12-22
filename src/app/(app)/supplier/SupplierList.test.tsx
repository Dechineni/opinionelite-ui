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

import SupplierList from "./SupplierList";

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

const suppliers = [
  {
    id: "supplier-1",
    code: "S1007",
    name: "Test Supplier",
    countryCode: "US",
  },
  {
    id: "supplier-2",
    code: "S1010",
    name: "Drako",
    countryCode: "IN",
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

describe("OE-PERF-05 Supplier List UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url.includes("view=list")) {
          return jsonResponse({
            items: suppliers,
            total: 2,
          });
        }

        if (url.includes("api=1")) {
          return jsonResponse({
            items: [],
            total: 1,
          });
        }

        return jsonResponse({
          items: suppliers,
          total: 2,
        });
      })
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads suppliers using the optimized API", async () => {
    render(<SupplierList />);

    expect(
      await screen.findByText("Test Supplier")
    ).toBeTruthy();

    expect(screen.getByText("Drako")).toBeTruthy();

    expect(screen.getByText("Total-2")).toBeTruthy();

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        "/api/supplier?view=list"
      ),
      expect.objectContaining({
        cache: "no-store",
        signal: expect.any(AbortSignal),
      })
    );
  });

  it("preserves supplier edit navigation", async () => {
    render(<SupplierList />);

    await screen.findByText("Test Supplier");

    const editButtons = screen.getAllByRole("button", {
      name: "Edit",
    });

    fireEvent.click(editButtons[0]);

    expect(mocks.push).toHaveBeenCalledWith(
      "/supplier/supplier-1/edit"
    );
  });

  it("shows an error and Retry button when loading fails", async () => {
    const fetchMock = vi.mocked(fetch);

    fetchMock.mockImplementation(
      async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url.includes("view=list")) {
          return jsonResponse(
            { error: "Server unavailable" },
            500
          );
        }

        return jsonResponse({
          items: [],
          total: 0,
        });
      }
    );

    render(<SupplierList />);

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

    vi.mocked(fetch).mockImplementation(
      async (input: RequestInfo | URL) => {
        const url = String(input);

        if (url.includes("view=list")) {
          attempts++;

          if (attempts === 1) {
            return jsonResponse(
              { error: "Temporary failure" },
              500
            );
          }

          return jsonResponse({
            items: suppliers,
            total: 2,
          });
        }

        return jsonResponse({
          items: [],
          total: 0,
        });
      }
    );

    render(<SupplierList />);

    const retryButton = await screen.findByRole(
      "button",
      { name: "Retry" }
    );

    fireEvent.click(retryButton);

    expect(
      await screen.findByText("Test Supplier")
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

  fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes("view=list")) {
      const params = new URL(url, "http://localhost:3000").searchParams;
      const page = Number(params.get("page"));

      if (page === 2) {
        return jsonResponse({
          items: [],
          total: 5,
        });
      }

      return jsonResponse({
        items: suppliers,
        total: 15,
      });
    }

    return jsonResponse({
      items: [],
      total: 0,
    });
  });

  render(<SupplierList />);

  await screen.findByText("Test Supplier");

  fireEvent.click(
    screen.getByRole("button", { name: "2" })
  );

  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("page=2"),
      expect.anything()
    );
  });

  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("page=1"),
      expect.anything()
    );
  });

  expect(
    await screen.findByText("Test Supplier")
  ).toBeTruthy();
});

it("does not allow an older search response to overwrite newer results", async () => {
  const fetchMock = vi.mocked(fetch);

  let resolveOldRequest:
    | ((response: Response) => void)
    | undefined;

  fetchMock.mockImplementation(
    async (input: RequestInfo | URL) => {
      const url = String(input);

      if (!url.includes("view=list")) {
        return jsonResponse({
          items: [],
          total: 0,
        });
      }

      const searchParams = new URL(
        url,
        "http://localhost:3000"
      ).searchParams;

      const q = searchParams.get("q");

      if (q === "S1001") {
        return new Promise<Response>((resolve) => {
          resolveOldRequest = resolve;
        });
      }

      if (q === "S1010") {
        return jsonResponse({
          items: [suppliers[1]],
          total: 1,
        });
      }

      return jsonResponse({
        items: suppliers,
        total: 2,
      });
    }
  );

  render(<SupplierList />);

  await screen.findByText("Test Supplier");

  const searchInput = screen.getByPlaceholderText("Search...");

  fireEvent.change(searchInput, {
    target: { value: "S1001" },
  });

  await waitFor(() => {
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("q=S1001")
      )
    ).toBe(true);
  });

  fireEvent.change(searchInput, {
    target: { value: "S1010" },
  });

  expect(
    await screen.findByText("Drako")
  ).toBeTruthy();

  await waitFor(() => {
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("q=S1010")
      )
    ).toBe(true);
  });

  await act(async () => {
    resolveOldRequest?.(
      jsonResponse({
        items: [suppliers[0]],
        total: 1,
      })
    );
  });

  expect(screen.getByText("Drako")).toBeTruthy();

  expect(
    screen.queryByText("Test Supplier")
  ).toBeNull();
});
});
