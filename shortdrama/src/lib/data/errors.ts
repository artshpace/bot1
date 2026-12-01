/** Raised when a database request fails; caught by route error boundaries. */
export class DataError extends Error {
  override name = "DataError";
  constructor(context: string, cause: { message: string; code?: string }) {
    super(`${context}: ${cause.message}`, { cause });
  }
}

export function unwrap<T>(result: { data: T | null; error: { message: string; code?: string } | null }, context: string): T {
  if (result.error) {
    throw new DataError(context, result.error);
  }
  if (result.data === null) {
    throw new DataError(context, { message: "empty response" });
  }
  return result.data;
}
