import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import QuotasPanel from "./QuotasPanel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const quota = (n: number, targetCompletes = 0) => ({
    id: `quota-${n}`, quotaName: `Quota ${n}`, sortOrder: n, status: "Open",
    targetCompletes, quotaCount: 0, quotaPercent: 0, totalAccesses: 0,
    prescreenClicks: 0, completes: 0, terminates: 0, overQuotas: 0, oeOverQuotas: 0,
});
const summary = { totalTargetCompletes: 15, totalCompletes: 10, percentage: 66.67 };
const result = (items: ReturnType<typeof quota>[], page = 1, pageSize = 10, totalItems = 63) => ({
    items, summary, pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize), totalProjectQuotas: 63 },
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fetchMock = vi.fn();
const params = (call: unknown[]) => new URL(String(call[0]), "http://localhost:3000").searchParams;
const rows = (start: number, length: number) => Array.from({ length }, (_, i) => quota(start + i));

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function initial() {
    fetchMock.mockResolvedValueOnce(json(result(rows(1, 10))));
    render(<QuotasPanel projectId="SR8477" />);
    await screen.findByText("Showing 1 to 10 of 63 quotas");
}

describe("QuotasPanel - OE-PERF-01D frontend pagination", () => {
    it("requests the first bounded page and navigates to the next page", async () => {
        await initial();
        expect(params(fetchMock.mock.calls[0]).get("pageSize")).toBe("10");
        expect(params(fetchMock.mock.calls[0]).get("page")).toBe("1");
        expect(screen.getAllByRole("spinbutton")).toHaveLength(10);
        fetchMock.mockResolvedValueOnce(json(result(rows(11, 10), 2)));
        fireEvent.click(screen.getByRole("button", { name: "Next page" }));
        await screen.findByText("Showing 11 to 20 of 63 quotas");
        expect(params(fetchMock.mock.calls[1]).get("page")).toBe("2");
        expect(screen.queryByText("Quota 1")).toBeNull();
    });

    it("changes page size and resets to page one", async () => {
        await initial();
        fetchMock.mockResolvedValueOnce(json(result(rows(11, 10), 2)));
        fireEvent.click(screen.getByRole("button", { name: "Next page" }));
        await screen.findByText("Showing 11 to 20 of 63 quotas");
        fetchMock.mockResolvedValueOnce(json(result(rows(1, 25), 1, 25)));
        fireEvent.change(screen.getByLabelText("Quotas per page"), { target: { value: "25" } });
        await screen.findByText("Showing 1 to 25 of 63 quotas");
        expect(params(fetchMock.mock.calls[2]).get("pageSize")).toBe("25");
        expect(params(fetchMock.mock.calls[2]).get("page")).toBe("1");
    });

    it("debounces search and keeps the project summary for empty filtered results", async () => {
        await initial();
        fetchMock.mockResolvedValueOnce(json(result([], 1, 10, 0)));
        const input = screen.getByLabelText("Search quotas");
        fireEvent.change(input, { target: { value: "a" } });
        fireEvent.change(input, { target: { value: "absent" } });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await screen.findByText("No quotas match your search or status filter.", {}, { timeout: 2000 });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(params(fetchMock.mock.calls[1]).get("search")).toBe("absent");
        expect(screen.getByText("Showing 0 to 0 of 0 quotas")).toBeTruthy();
        expect(screen.getByText("66.67%")).toBeTruthy();
        expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("clears page selection when the status filter changes", async () => {
        await initial();
        fireEvent.click(screen.getByLabelText("Select all quotas on this page"));
        expect((screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement).disabled).toBe(false);
        fetchMock.mockResolvedValueOnce(json(result([{ ...quota(20), status: "Close" }], 1, 10, 1)));
        fireEvent.change(screen.getByLabelText("Quota status"), { target: { value: "Close" } });
        await screen.findByText("Showing 1 to 1 of 1 quotas");
        expect(params(fetchMock.mock.calls[1]).get("status")).toBe("Close");
        expect((screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("does not PATCH an unchanged target, but saves a changed target and refreshes", async () => {
        await initial();
        const input = screen.getByLabelText("Target completes for Quota 1");
        fireEvent.blur(input);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        fetchMock.mockResolvedValueOnce(json({ success: true, quota: quota(1, 7) }));
        fetchMock.mockResolvedValueOnce(json(result([quota(1, 7), ...rows(2, 9)])));
        fireEvent.change(input, { target: { value: "7" } });
        fireEvent.blur(input);
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
        expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: "PATCH", body: JSON.stringify({ targetCompletes: 7 }) });
        await waitFor(() => expect((screen.getByLabelText("Target completes for Quota 1") as HTMLInputElement).value).toBe("7"));
    });

    it("deletes only visible selections and accepts the server-clamped page", async () => {
        fetchMock.mockResolvedValueOnce(json(result(rows(1, 10), 1, 10, 11)));
        render(<QuotasPanel projectId="SR8477" />);
        await screen.findByText("Showing 1 to 10 of 11 quotas");
        fireEvent.click(screen.getByLabelText("Select all quotas on this page"));
        fetchMock.mockResolvedValueOnce(json(result([quota(11)], 2, 10, 11)));
        fireEvent.click(screen.getByRole("button", { name: "Next page" }));
        await screen.findByText("Showing 11 to 11 of 11 quotas");
        expect((screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(screen.getByLabelText("Select all quotas on this page"));
        fireEvent.click(screen.getByRole("button", { name: "Delete" }));
        fetchMock.mockResolvedValueOnce(json({ success: true }));
        fetchMock.mockResolvedValueOnce(json(result(rows(1, 10), 1, 10, 10)));
        fireEvent.click(screen.getByRole("button", { name: "Yes" }));
        await screen.findByText("Showing 1 to 10 of 10 quotas");
        expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: "DELETE", body: JSON.stringify({ quotaIds: ["quota-11"] }) });
        expect(params(fetchMock.mock.calls[3]).get("page")).toBe("2");
        expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("ignores a stale response after a newer filter request finishes", async () => {
        let finish!: (response: Response) => void;
        fetchMock.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
        fetchMock.mockResolvedValueOnce(json(result([], 1, 10, 0)));
        render(<QuotasPanel projectId="SR8477" />);
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        fireEvent.change(screen.getByLabelText("Quota status"), { target: { value: "Close" } });
        await screen.findByText("Showing 0 to 0 of 0 quotas");
        await act(async () => { finish(json(result(rows(1, 10)))); });
        expect(screen.queryByText("Quota 1")).toBeNull();
        expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(true);
    });

    it("shows request errors and allows retry rather than pretending there are no quotas", async () => {
        fetchMock.mockResolvedValueOnce(json({ error: "Database unavailable" }, 500));
        render(<QuotasPanel projectId="SR8477" />);
        expect((await screen.findByRole("alert")).textContent).toContain("Database unavailable");
        fetchMock.mockResolvedValueOnce(json(result(rows(1, 10))));
        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
        await screen.findByText("Showing 1 to 10 of 63 quotas");
    });
});
