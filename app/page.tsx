import type { Metadata } from "next";
import { connection } from "next/server";
import { Check, FileCode2, Gift, Shuffle } from "lucide-react";
import { Header } from "@/components/chrome";
import { LandingLive } from "@/components/landing-live";
import { getStats } from "@/lib/events-store";
import { appOrigin } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const steps = [
  { icon: FileCode2, title: "Gift a post", text: "Submit an article you’ve written on DEV." },
  { icon: Shuffle, title: "Get matched", text: "We’ll randomly match you with another developer’s article." },
  { icon: Gift, title: "Unwrap your gift", text: "Return on reveal day to discover a new perspective." },
];

const rules = [
  "Submit an article you wrote yourself.",
  "Make sure your article is publicly accessible on DEV.",
  "Each DEV author can submit one article per edition.",
  "Each article can be submitted once.",
  "You’ll receive another developer’s article.",
  <>Respect the DEV <a className="text-link" href="https://dev.to/code-of-conduct" target="_blank" rel="noopener noreferrer">code of conduct</a>.</>,
  "Save your personal reveal link and return on reveal day.",
];

export default async function Home() {
  await connection();
  const stats = await getStats().catch(() => null);

  return <>
    <Header edition={stats?.event.edition} />
    <main id="main">
      <LandingLive initial={stats} origin={`${appOrigin()}/`}
        steps={<section className="how" id="how-it-works" aria-labelledby="how-heading">
          <div className="section-heading">
            <h2 id="how-heading">How it works</h2>
          </div>
          <div className="steps">
            {steps.map(({ icon: Icon, title, text }) => <div className="panel step" key={title}>
              <span className="panel-icon"><Icon size={21} aria-hidden="true" /></span>
              <h3>{title}</h3><p>{text}</p>
            </div>)}
          </div>
        </section>}
        rules={<section className="panel" id="rules" aria-labelledby="rules-heading">
          <h2 id="rules-heading">Participation rules</h2>
          <ul className="rules">
            {rules.map((rule, index) => <li key={index}><Check size={14} aria-hidden="true" /><span>{rule}</span></li>)}
          </ul>
          <p className="form-note">Enjoyed your gift? A reaction or thoughtful comment on DEV is a lovely way to thank the writer.</p>
        </section>}
      />
    </main>
  </>;
}
