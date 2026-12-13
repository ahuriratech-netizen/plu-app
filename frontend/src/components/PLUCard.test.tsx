// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";

// Newer Node versions ship their own global localStorage that shadows jsdom's;
// the auth store reads it at import time, so provide one before imports run.
vi.hoisted(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    },
  });
});
import { render, screen, cleanup } from "@testing-library/react";
import { PLUCard, maskPhone, NOT_PROVIDED, VERIFY_BASE_URL } from "./PLUCard";

const full = {
  name: "Jane Akello",
  pcNumber: "PC-100001",
  photoPath: "abc.jpg",
  role: "CADRE",
  isAdmin: false,
  status: "ACTIVE",
  region: "Central",
  location: "Kampala",
  subCounty: "Nakawa",
  village: "Naguru",
  parish: "Bukoto",
  phone: "+256772123456",
  createdAt: "2024-02-07T10:00:00Z",
  expiresAt: "2029-02-07T10:00:00Z",
};

afterEach(cleanup);

describe("PLUCard", () => {
  it("renders all fields", () => {
    render(<PLUCard member={full} />);
    for (const t of ["Jane Akello", "PC-100001", "Central", "Kampala", "Nakawa", "Naguru / Bukoto", "+256 772 *** 456"]) {
      expect(screen.getAllByText(t, { exact: false }).length).toBeGreaterThan(0);
    }
    expect(screen.getByLabelText("Role: Member")).toBeTruthy();
    expect(screen.getByLabelText("Membership status: Active")).toBeTruthy();
    expect(screen.getByAltText("Photo of Jane Akello")).toBeTruthy();
    expect(screen.getByText("7 Feb 2024")).toBeTruthy();
    expect(screen.getByText("7 Feb 2029")).toBeTruthy();
  });

  it('shows "Not provided" for missing fields, never blank', () => {
    render(<PLUCard member={{ name: "No Data" }} />);
    // region, district, sub-county, village, phone, joined, expires, status, PC, verification
    expect(screen.getAllByText(NOT_PROVIDED, { exact: false }).length).toBeGreaterThanOrEqual(8);
    expect(screen.getByLabelText("Initials of No Data").textContent).toBe("ND");
  });

  it("handles a null member without crashing", () => {
    render(<PLUCard member={null} variant="hero" />);
    expect(screen.getAllByText(NOT_PROVIDED, { exact: false }).length).toBeGreaterThan(0);
  });

  it("compact variant is a single row capped under 100px", () => {
    const { container } = render(<PLUCard member={full} variant="compact" />);
    const card = container.querySelector('[data-variant="compact"]') as HTMLElement;
    expect(card.className).toMatch(/max-h-\[96px\]/);
    expect(container.querySelector("dl")).toBeNull();
  });

  it("QR URL matches /verify/{pcNumber}", () => {
    const { container } = render(<PLUCard member={full} />);
    const qr = container.querySelector('[data-testid="plu-card-qr"]');
    expect(qr?.getAttribute("data-url")).toBe(VERIFY_BASE_URL + "PC-100001");
    expect(VERIFY_BASE_URL).toMatch(/\/verify\/$/);
  });

  it("maps admin flags to the gold Super Admin badge", () => {
    render(<PLUCard member={{ ...full, isAdmin: true }} />);
    expect(screen.getByLabelText("Role: Super Admin")).toBeTruthy();
  });
});

describe("maskPhone", () => {
  it("masks the middle digits", () => {
    expect(maskPhone("+256772123456")).toBe("+256 772 *** 456");
    expect(maskPhone("0772123456")).toBe("077 *** 456");
    expect(maskPhone("")).toBeNull();
  });
});
