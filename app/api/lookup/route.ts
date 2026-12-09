import { AppError, errorResponse, noStore } from "@/lib/errors";
import { findRevealSlug } from "@/lib/participants";
import { limitRequest } from "@/lib/rate-limit";
import { giftPath } from "@/lib/site";
import { revealName } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const input = new URL(request.url).searchParams.get("username")?.trim().replace(/^@/, "");
    const username = revealName.safeParse(input);
    if (!username.success) throw new AppError("invalid_username", "Enter your DEV username, for example @yourname.", 400);
    await limitRequest(request, "lookup");
    return Response.json({ revealPath: giftPath(await findRevealSlug(username.data)) }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
