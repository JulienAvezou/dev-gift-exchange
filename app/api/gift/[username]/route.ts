import { errorResponse, noStore } from "@/lib/errors";
import { getGift } from "@/lib/reveal";

export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await context.params;
    const options = new URL(request.url).searchParams;
    const mode = options.has("status") ? "status" : options.has("unwrap") ? "check" : "gift";
    return Response.json(await getGift(username, mode), { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
