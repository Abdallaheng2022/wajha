export type ImportField = "name" | "address" | "phone" | "whatsapp" | "status" | "lat" | "lng";
export type ImportValues = Partial<Record<ImportField, string | number | null>>;

export type ImportRow =
  | { row: number; action: "create"; values: ImportValues }
  | { row: number; action: "update"; id: string; label: string; changes: ImportValues }
  | { row: number; action: "unchanged"; id: string; label: string }
  | { row: number; action: "error"; errors: string[] };

export type ImportSummary = { create: number; update: number; unchanged: number; error: number };
export type ImportPreview = { summary: ImportSummary; rows: ImportRow[]; applied: boolean };
export type BrandOption = { id: string; name: string; can_create: boolean };
