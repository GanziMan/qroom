/** Why an AI call failed. Every kind here means "refund the credit and mark the job failed". */
export type AiErrorKind = "refusal" | "max_tokens" | "parse" | "api" | "bad_image";

export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = "AiError";
  }
}
