import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';

export class GeminiApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly retryable?: boolean,
  ) {
    super(detail);
    this.name = 'GeminiApiError';
  }
}

/** Whether BullMQ should retry the AI job (transient Gemini/network failures). */
export function isRetryableGeminiError(error: GeminiApiError): boolean {
  if (error.retryable === false) return false;
  if (error.retryable === true) return true;

  if (error.status === 429) return true;
  if (error.status === 408 || error.status === 504 || error.status === 503) return true;
  if (error.status >= 500) return true;

  return false;
}

export function resolveGeminiApiModel(modelId: string): string {
  const id = modelId.trim().toLowerCase();

  if (
    id.includes('flash') ||
    id === 'gemini-2.0-flash' ||
    id === 'gemini-1.5-flash' ||
    id === 'gemini-2.5-flash'
  ) {
    return 'gemini-2.5-flash';
  }

  if (
    id.includes('pro') ||
    id === 'gemini-pro' ||
    id === 'gemini-1.5-pro' ||
    id === 'gemini-2.5-pro'
  ) {
    return 'gemini-2.5-pro';
  }

  return modelId;
}

export function parseGeminiErrorBody(errorBody: string): string {
  try {
    const parsed = JSON.parse(errorBody) as {
      error?: { message?: string };
    };
    const message = parsed.error?.message?.trim();
    if (message) return message;
  } catch {
    // fall through
  }

  const trimmed = errorBody.trim();
  return trimmed ? trimmed.slice(0, 400) : 'Gemini API request failed';
}

export function throwGeminiHttpException(error: GeminiApiError): never {
  const detail = error.detail;

  if (error.status === 429) {
    throw new ServiceUnavailableException(
      'Gemini API quota exceeded. Wait a minute and try again, or check your Google AI plan and billing.',
    );
  }

  if (error.status === 401 || error.status === 403) {
    throw new BadRequestException(
      'Gemini API key is invalid or lacks permission. Set GEMINI_API_KEY in the server environment.',
    );
  }

  if (error.status === 404) {
    throw new BadRequestException(
      'The selected Gemini model is not available. Set GEMINI_MODEL in the server environment.',
    );
  }

  throw new ServiceUnavailableException(
    detail.length > 240 ? `${detail.slice(0, 240)}…` : detail,
  );
}

export function throwMissingGeminiApiKey(): never {
  throw new BadRequestException(
    'No Gemini API key configured. Set GEMINI_API_KEY in the server environment.',
  );
}
