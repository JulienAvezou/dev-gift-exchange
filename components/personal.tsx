import { ArrowLeft, Gift } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Header } from "./chrome";
import { ParticipantLookup } from "./forms";

export const personalMetadata = { robots: { index: false, follow: false } };

export function PersonalShell({ edition, children }: { edition?: number; children: ReactNode }) {
  return <>
    <Header edition={edition} />
    <main id="main" className="narrow-shell personal">
      <Link className="ghost-link back-link" href="/"><ArrowLeft size={16} /> Back to the exchange</Link>
      {children}
    </main>
  </>;
}

export function PersonalUnavailable({ missing = false }: { missing?: boolean }) {
  return <PersonalShell>
    <section className="panel error-panel">
      <span className="panel-icon"><Gift size={22} aria-hidden="true" /></span>
      <h1>{missing ? "We couldn’t find that gift" : "The exchange is temporarily unavailable"}</h1>
      <p className="panel-desc">{missing
        ? "Check the spelling or try the DEV username you used when you joined."
        : "Please try again shortly. You can also look up your reveal page using your DEV username."}</p>
      <ParticipantLookup />
    </section>
  </PersonalShell>;
}
