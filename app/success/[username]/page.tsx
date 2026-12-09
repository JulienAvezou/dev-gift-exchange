import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ConfirmationConfetti } from "@/components/confetti";
import { Avatar } from "@/components/media";
import { PersonalShell, PersonalUnavailable, personalMetadata } from "@/components/personal";
import { CalendarButton, CopyGroup, InvitationActions, ShareCard } from "@/components/share";
import { DateLabel } from "@/components/time";
import { AppError } from "@/lib/errors";
import { getGift } from "@/lib/reveal";
import { getParticipant } from "@/lib/participants";
import { participationCaption } from "@/lib/sharing";
import { appOrigin, giftPath, giftUrl } from "@/lib/site";

export const metadata: Metadata = { ...personalMetadata, title: "You’re in! · The DEV Gift Exchange" };

export default async function Success({ params }: { params: Promise<{ username: string }> }) {
  await connection();
  const { username } = await params;
  const result = await Promise.all([getGift(username), getParticipant(username)]).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) notFound();
    return null;
  });
  if (!result) return <PersonalUnavailable />;
  const [{ event, participant }, { article }] = result;

  const open = event.state === "registration_open";
  const personal = giftUrl(participant.slug);
  const origin = `${appOrigin()}/`;
  return <PersonalShell edition={event.edition}>
    <ConfirmationConfetti />
    <section className="panel personal-hero">
      <div>
        <Avatar url={participant.avatar} username={participant.username} />
        <h1>You’re in, <span>@{participant.username}!</span></h1>
        <p className="panel-desc">Your gift is wrapped and ready to find its new reader.</p>
        <p className="form-note">Your article <a className="text-link" href={article.url} target="_blank" rel="noopener noreferrer">{article.title}</a></p>
      </div>
      <Image className="personal-art" src="/illustrations/gift.svg" width={560} height={465} alt="" />
    </section>
    <section className="panel">
      <h2>Your personal reveal link</h2>
      <p className="panel-desc"><strong>Bookmark this link and come back on reveal day to discover your gift.</strong></p>
      <p className="official">Your local time <DateLabel iso={event.revealAt} /> · Official reveal <DateLabel iso={event.revealAt} official /></p>
      <Link className="personal-url" href={giftPath(participant.slug)} prefetch={false}>{personal}</Link>
      <CopyGroup items={[{ label: "Copy reveal link", text: personal, feedback: "Reveal link copied!", link: true }]} />
      <div className="invitation-actions">
        <Link href={giftPath(participant.slug)} prefetch={false} className="btn btn-primary">Visit my reveal page <ArrowUpRight size={16} /></Link>
        <CalendarButton slug={participant.slug} />
      </div>
      <p className="form-note">Your reveal page is public. You can <Link href="/#find-my-gift" className="text-link">recover it using your DEV username</Link>.</p>
    </section>
    <section className="panel">
      <h2>{open ? "Invite a developer" : "Share the exchange"}</h2>
      <InvitationActions url={origin} open={open} />
    </section>
    <ShareCard kind="participation" slug={participant.slug} caption={participationCaption(open)} url={origin} />
  </PersonalShell>;
}
