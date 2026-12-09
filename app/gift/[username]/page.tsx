import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { GiftExperience } from "@/components/gift-experience";
import { PersonalShell, PersonalUnavailable, personalMetadata } from "@/components/personal";
import { AppError } from "@/lib/errors";
import { getGift } from "@/lib/reveal";
import { appOrigin, giftUrl } from "@/lib/site";

export const metadata: Metadata = { ...personalMetadata, title: "Your gift · The DEV Gift Exchange" };

export default async function GiftPage({ params }: { params: Promise<{ username: string }> }) {
  await connection();
  const { username } = await params;
  const initial = await getGift(username).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) notFound();
    return null;
  });
  if (!initial) return <PersonalUnavailable />;

  return <PersonalShell edition={initial.event.edition}>
    <GiftExperience initial={initial} origin={`${appOrigin()}/`} personalUrl={giftUrl(initial.participant.slug)} />
  </PersonalShell>;
}
