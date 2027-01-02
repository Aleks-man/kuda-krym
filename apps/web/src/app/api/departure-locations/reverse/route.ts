import {
  departureLocationReverseQuerySchema,
  departureLocationReverseResponseSchema,
} from "@kuda-krym/contracts";
import { NextResponse } from "next/server";
import { createApiErrorResponse } from "@/shared/api/api-error-response";
import { createApiProxyHeaders } from "@/shared/api/api-proxy-headers";

export async function GET(request: Request) {
  const query = departureLocationReverseQuerySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!query.success)
    return createApiErrorResponse({
      code: "VALIDATION_ERROR",
      message: "Некорректные координаты",
      status: 400,
    });
  try {
    const url = new URL(
      "/api/departure-locations/reverse",
      process.env.API_URL ?? "http://127.0.0.1:4000",
    );
    url.searchParams.set("latitude", String(query.data.latitude));
    url.searchParams.set("longitude", String(query.data.longitude));
    const response = await fetch(url, {
      headers: createApiProxyHeaders(request.headers),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Location lookup failed");
    return NextResponse.json(
      departureLocationReverseResponseSchema.parse(await response.json()),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return createApiErrorResponse({
      code: "LOCATION_PROVIDER_UNAVAILABLE",
      message: "Не удалось определить название населённого пункта",
      status: 503,
    });
  }
}
