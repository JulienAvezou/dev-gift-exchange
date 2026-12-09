import { errorResponse } from "@/lib/errors";
import { assertRevealCardAvailable, getGift } from "@/lib/reveal";
import { socialImage } from "@/lib/social-image";

export async function GET(_request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await context.params;
    const snapshot = await getGift(username, "gift");
    const gift = assertRevealCardAvailable(snapshot);
    return await socialImage({ kind: "reveal", event: snapshot.event, participant: snapshot.participant, gift });
  } catch (error) {
    return errorResponse(error);
  }
}
