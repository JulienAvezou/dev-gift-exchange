export class AppError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
  }
}

export const noStore = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export function notFoundError() {
  return new AppError("not_found", "We couldn’t find a reveal page for that DEV username.", 404);
}

export function errorResponse(error: unknown) {
  const known = error instanceof AppError ? error
    : new AppError("unavailable", "The exchange is temporarily unavailable. Please try again shortly.", 503);
  return Response.json({ error: { code: known.code, message: known.message } }, {
    status: known.status,
    headers: { ...noStore, ...(known.status === 429 ? { "Retry-After": "600" } : {}) },
  });
}

export async function readJson(request: Request, limit = 4096): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new AppError("invalid_request", "Send the form as JSON.", 415);
  }
  const stream = request.body?.getReader();
  if (!stream) throw new AppError("invalid_request", "The form is empty.", 400);
  const decoder = new TextDecoder();
  let size = 0;
  let data = "";
  while (true) {
    const part = await stream.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > limit) {
      await stream.cancel();
      throw new AppError("too_large", "This submission is too large.", 413);
    }
    data += decoder.decode(part.value, { stream: true });
  }
  try {
    return JSON.parse(data + decoder.decode());
  } catch {
    throw new AppError("invalid_request", "The submitted form could not be read.", 400);
  }
}
