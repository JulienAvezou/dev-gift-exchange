import { errorResponse, noStore } from "@/lib/errors";
import { getStats } from "@/lib/events-store";

export async function GET() {
  try {
    const { event, participantCount } = await getStats();
    return Response.json({ ...event, participantCount }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
