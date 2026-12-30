import {
  AuditEventListResponseSchema,
  TripAuditReportSchema,
  type AuditCategory,
  type AuditEventListResponse,
  type AuditExportFormat,
} from "../schemas/audit";

export interface FetchAuditEventsParams {
  vehicleId?: string | null;
  category?: AuditCategory | null;
  limit?: number;
}

export interface DownloadedAuditReport {
  filename: string;
  content: string;
  mimeType: string;
}

function extractFilenameFromHeader(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return match?.[1]?.trim() || fallback;
}

export async function fetchAuditEvents(
  params: FetchAuditEventsParams = {},
): Promise<AuditEventListResponse> {
  const query = new URLSearchParams();
  if (params.vehicleId) query.set("vehicle_id", params.vehicleId);
  if (params.category) query.set("category", params.category);
  if (params.limit !== undefined) query.set("limit", String(params.limit));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const response = await fetch(`/api/audit/events${suffix}`);
  if (!response.ok) {
    throw new Error(`Denetim günlüğü alınamadı (${response.status})`);
  }
  const raw: unknown = await response.json();
  return AuditEventListResponseSchema.parse(raw);
}

export async function fetchTripAuditExport(
  format: AuditExportFormat,
  vehicleId?: string | null,
): Promise<DownloadedAuditReport> {
  const query = new URLSearchParams({ format });
  if (vehicleId) query.set("vehicle_id", vehicleId);
  const response = await fetch(`/api/audit/export?${query.toString()}`);
  if (!response.ok) {
    throw new Error(`Sefer raporu dışa aktarılamadı (${response.status})`);
  }
  const disposition = response.headers.get("content-disposition");
  if (format === "json") {
    const raw: unknown = await response.json();
    const validated = TripAuditReportSchema.parse(raw);
    return {
      filename: extractFilenameFromHeader(
        disposition,
        `sarjai-sefer-raporu-seed${validated.seed}.json`,
      ),
      content: JSON.stringify(validated, null, 2),
      mimeType: "application/json;charset=utf-8",
    };
  }
  const markdown = await response.text();
  if (!markdown.startsWith("# ")) {
    throw new Error("Markdown sefer raporu başlık doğrulamasından geçemedi.");
  }
  return {
    filename: extractFilenameFromHeader(disposition, "sarjai-sefer-raporu.md"),
    content: markdown,
    mimeType: "text/markdown;charset=utf-8",
  };
}

export function triggerBrowserDownload(report: DownloadedAuditReport): void {
  if (typeof URL.createObjectURL !== "function" || /jsdom/i.test(navigator.userAgent)) {
    return;
  }
  const blob = new Blob([report.content], { type: report.mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = report.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
