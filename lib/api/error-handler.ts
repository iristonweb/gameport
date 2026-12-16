import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'INVALID_JSON'
  | 'INTERNAL_ERROR'
  | string;
export type ApiErrorPayload = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
};
function makeRequestId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
export function apiError(
  code: ApiErrorCode,
  message: string,
  status = 400,
  details?: unknown
): Response {
  const payload: ApiErrorPayload = {
    error: {
      code,
      message,
      requestId: makeRequestId(),
      details,
    },
  };
  return NextResponse.json(payload, { status });
}
export function handleApiError(error: unknown): Response {
  if (error instanceof ZodError) {
    return apiError('VALIDATION_ERROR', 'Некорректные данные', 422, error.flatten());
  }
  if (error instanceof SyntaxError) {
    return apiError('INVALID_JSON', 'Некорректный JSON', 400);
  }
  const message = error instanceof Error ? error.message : 'Внутренняя ошибка сервера';
  return apiError('INTERNAL_ERROR', message, 500);
}
export async function withApiErrors<T extends Response>(
  handler: () => Promise<T>
): Promise<T | Response> {
  try {
    return await handler();
  } catch (error) {
    return handleApiError(error) as Response;
  }
}