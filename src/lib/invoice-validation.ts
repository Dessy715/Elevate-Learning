import { z } from "zod";

export const invoiceRequestSchema = z.object({
  companyName: z.string().trim().min(1).max(200),
  workEmail: z.string().trim().email().max(254),
  seats: z.number().int().min(2).max(250),
  message: z.string().trim().max(5000),
});
