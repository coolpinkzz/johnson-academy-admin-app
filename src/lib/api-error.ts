import { isAxiosError } from "axios";

/** Message sent by the API (`{ code, message }`), or the fallback for network/unknown errors. */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}
