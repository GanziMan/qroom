import { NextResponse } from "next/server";

/** JSON error with a stable code for the client and a message a host can read. */
export function apiError(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status });
}
