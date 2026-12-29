import { describe, expect, it } from "vitest";
import { invoiceRequestSchema } from "@/lib/invoice-validation";

describe("invoice request validation", () => {
  it("rejects work email addresses without a valid domain", () => {
    const result = invoiceRequestSchema.safeParse({
      companyName: "Example Company",
      workEmail: "person@internal",
      seats: 5,
      message: "",
    });

    expect(result.success).toBe(false);
  });

  it("trims valid invoice details before saving", () => {
    const result = invoiceRequestSchema.safeParse({
      companyName: " Example Company ",
      workEmail: " person@example.com ",
      seats: 5,
      message: " ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.companyName).toBe("Example Company");
      expect(result.data.workEmail).toBe("person@example.com");
    }
  });
});
