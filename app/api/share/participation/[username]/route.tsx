import { errorResponse } from "@/lib/errors";
import { getGift } from "@/lib/reveal";
import { socialImage } from "@/lib/social-image";

export async function GET(_request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await context.params;
    const { participant, event } = await getGift(username);
    return await socialImage({ kind: "participation", event, participant });
  } catch (error) {
    return errorResponse(error);
  }
}
