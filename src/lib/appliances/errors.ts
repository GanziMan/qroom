/** appliances.error codes written by the analysis job, and what the host sees. */
export const ANALYSIS_ERRORS = {
  needs_closeup: "We couldn't read the buttons. Take a closer, sharper photo of the control panel.",
  unknown: "We couldn't tell which appliance this is. Try a photo that shows the whole control panel.",
  refusal: "We couldn't analyse this photo. Try another photo of the control panel.",
  bad_image: "We couldn't open this photo. Use a JPEG or PNG and try again.",
  failed: "Something went wrong on our side. Your credit was returned; please try again.",
} as const;

export type AnalysisErrorCode = keyof typeof ANALYSIS_ERRORS;

export function analysisErrorMessage(code: string | null | undefined): string {
  return ANALYSIS_ERRORS[(code ?? "failed") as AnalysisErrorCode] ?? ANALYSIS_ERRORS.failed;
}
