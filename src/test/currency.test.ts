import { describe, expect, it } from "vitest";
import { formatCurrency, formatPrice } from "@/lib/academy-types";

describe("academy currency formatting", () => {
  it("formats course prices as Ghana cedis", () => {
    expect(formatPrice(4900)).toBe("GH₵49");
  });

  it("can still format previously issued USD invoices accurately", () => {
    expect(formatCurrency(4900, "USD")).toBe("$49");
  });
});
