import {
  apiErrorSchema,
  bestDaysQueryParamsSchema,
  bestDaysResponseSchema,
  coastalLocationListResponseSchema,
} from "@kuda-krym/contracts";
import { NextResponse } from "next/server";
import { createApiProxyHeaders } from "@/shared/api/api-proxy-headers";
import { createApiErrorResponse } from "@/shared/api/api-error-response";
import { getApiGatewayHeaders } from "@/shared/api/api-gateway-headers";

// A same-origin gateway keeps the private API address out of the browser.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("place");
  const query = bestDaysQueryParamsSchema.safeParse(
    Object.fromEntries(
      [...url.searchParams].filter(([key]) => key !== "place"),
    ),
  );
  if ((slug !== null && !/^[a-z0-9-]{1,100}$/.test(slug)) || !query.success) {
    return createApiErrorResponse({
      status: 400,
      code: "INVALID_BEST_DAYS_REQUEST",
      message: "Проверьте параметры подбора",
    });
  }
  try {
    const endpoint = slug
      ? "/api/coastal-locations/" +
        encodeURIComponent(slug) +
        "/best-days?" +
        new URLSearchParams(Object.entries(query.data).map(([key, value]) => [key, String(value)]))
      : "/api/coastal-locations";
    const response = await fetch(
      new URL(endpoint, process.env.API_URL ?? "http://127.0.0.1:4000"),
      {
        headers: createApiProxyHeaders(request.headers),
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]),
      },
    );
    const body: unknown = await response.json();
    if (!response.ok) {
      const error = apiErrorSchema.safeParse(body);
      return createApiErrorResponse({
        status:
          response.status >= 400 && response.status < 500
            ? response.status
            : 502,
        code: error.success ? error.data.error.code : "UPSTREAM_ERROR",
        message: error.success
          ? error.data.error.message
          : "Не удалось загрузить прогноз",
        headers: getApiGatewayHeaders(response.headers),
      });
    }
    return NextResponse.json(
      slug
        ? bestDaysResponseSchema.parse(body)
        : coastalLocationListResponseSchema.parse(body),
    );
  } catch {
    return createApiErrorResponse({
      status: 503,
      code: "BEST_DAYS_UNAVAILABLE",
      message: "Не удалось загрузить прогноз. Попробуйте ещё раз.",
    });
  }
}
