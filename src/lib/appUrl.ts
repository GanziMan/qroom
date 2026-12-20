/** Public base URL. QR codes encode this, so set it before printing stickers. */
export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** What an appliance or guide QR code points to. */
export function qrUrl(code: string): string {
  return `${appUrl()}/q/${code}`;
}
