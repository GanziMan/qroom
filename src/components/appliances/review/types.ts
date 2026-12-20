import type { CONTROL_KINDS, RISKS } from "@/lib/appliances/types";

export type EditableLabel = {
  key: string; // stable React key while editing
  photo_index: number;
  text_original: string | null;
  kind: (typeof CONTROL_KINDS)[number];
  box: { x: number; y: number; w: number; h: number };
  shape: "rect" | "circle";
  function_en: string;
  action_en: string;
  risk: (typeof RISKS)[number];
  confidence: number | null;
  is_verified: boolean;
  is_host_added: boolean;
};

export type EditableStep = { key: string; text_en: string; warning: boolean };
