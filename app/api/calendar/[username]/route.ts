import { calendarEvent } from "@/lib/calendar";
import { errorResponse, noStore } from "@/lib/errors";
import { getGift } from "@/lib/reveal";
import { giftUrl } from "@/lib/site";

export async function GET(_request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await context.params;
    const { event, participant } = await getGift(username);
    return new Response(calendarEvent(event.revealAt, giftUrl(participant.slug)), {
      headers: {
        ...noStore,
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="unwrap-your-dev-gift.ics"',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
