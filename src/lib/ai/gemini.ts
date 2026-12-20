import "server-only";
import { GoogleGenAI } from "@google/genai";

let client: GoogleGenAI | null = null;

/** Server-only Gemini client. Reads GOOGLE_AI_API_KEY. */
export function gemini(): GoogleGenAI {
  client ??= new GoogleGenAI({ apiKey: process.env.GOOGLE_AI_API_KEY! });
  return client;
}
