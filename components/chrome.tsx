import Image from "next/image";
import Link from "next/link";
import { siteName } from "@/lib/site";
import { ThemeToggle } from "./theme-toggle";

export function Header({ edition }: { edition?: number }) {
  return <header className="site-header">
    <div className="shell header-inner">
      <Link className="brand" href="/">
        <Image alt="" src="/brand.svg" width={36} height={36} />
        {siteName}
      </Link>
      <div className="header-tools">
        {edition && <span className="edition">{edition} Edition</span>}
        <ThemeToggle />
      </div>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="site-footer">
    <div className="shell footer-inner">
      <p>An independent community project built for the DEV community. Not affiliated with or endorsed by DEV or Forem.</p>
      <nav aria-label="Footer">
        <Link className="text-link" href="/#find-my-gift">Find my gift</Link>
        <a className="text-link" href="https://dev.to/">Visit DEV</a>
      </nav>
    </div>
  </footer>;
}
