import { articleByPath } from "@/lib/dev-api";
import { AppError, errorResponse, noStore, readJson } from "@/lib/errors";
import { activeEventSlug, assertRegistrationOpen, readEvent } from "@/lib/events-store";
import { registerArticle } from "@/lib/participants";
import { limitRequest } from "@/lib/rate-limit";
import { giftPath } from "@/lib/site";
import { participationInput } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = participationInput.safeParse(await readJson(request));
    if (!body.success) {
      const issue = body.error.issues[0];
      const message = issue.path[0] === "url"
        ? "Enter a public DEV article URL, like https://dev.to/username/my-article."
        : issue.path[0] === "ownsArticle" ? issue.message : "Please check the participation form.";
      throw new AppError("invalid_request", message, 400);
    }
    assertRegistrationOpen(await readEvent(activeEventSlug()));
    await limitRequest(request, "participate");
    const article = await articleByPath(body.data.url.namespace, body.data.url.slug);
    if (!article) throw new AppError("article_not_found", "We couldn’t find a published article at that DEV URL. Check the link and try again.", 404);
    const result = await registerArticle(article);
    const revealPath = giftPath(result.participant.slug);
    if (result.kind !== "registered") {
      const message = result.kind === "duplicate_article"
        ? `@${result.participant.username} has already gifted this article!`
        : `Looks like @${result.participant.username} is already part of the exchange! Each developer can gift one article per edition.`;
      return Response.json({ error: { code: result.kind, message }, revealPath }, { status: 409, headers: noStore });
    }
    return Response.json({ ...result.participant, revealPath }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
