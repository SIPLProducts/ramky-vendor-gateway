function responseBodyMessage(body: unknown): string | null {
  if (typeof body === 'string' && body.trim()) return body.trim();
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  for (const key of ['error', 'message']) {
    if (typeof record[key] === 'string' && record[key].trim()) return record[key].trim();
  }
  return null;
}

/** Reads the real JSON error returned by an edge function instead of only the SDK's generic HTTP error. */
export async function functionErrorMessage(error: unknown, data?: unknown, fallback = 'The request failed.'): Promise<string> {
  const dataMessage = responseBodyMessage(data);
  if (dataMessage) return dataMessage;

  const context = (error as { context?: any })?.context;
  if (context) {
    try {
      if (typeof context.json === 'function') {
        const message = responseBodyMessage(await context.json());
        if (message) return message;
      } else if (typeof context.text === 'function') {
        const text = await context.text();
        let body: unknown = text;
        try { body = JSON.parse(text); } catch { /* Plain-text response. */ }
        const message = responseBodyMessage(body);
        if (message) return message;
      }
    } catch { /* Use the SDK message when the response body is unavailable or invalid. */ }
  }

  const message = (error as { message?: unknown })?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}
