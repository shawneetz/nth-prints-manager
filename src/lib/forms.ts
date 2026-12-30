/**
 * shared form checks for the back office actions
 */

import { z } from "zod";
import type { ActionResult } from "@/components/action-form";

/**
 * shared rules for form fields
 */
export const positiveId = z.coerce.number().int().positive();
export const textField = (maximumLength = 500) => z.string().trim().max(maximumLength);

/**
 * checks a submitted form against its rules
 */
export const parseForm = <T extends z.ZodType>(schema: T, formData: FormData) =>
  schema.safeParse(Object.fromEntries(formData));
/**
 * returns the first error message
 */
export const showProblem = (error: z.ZodError): ActionResult => ({
  error: error.issues[0].message,
});
