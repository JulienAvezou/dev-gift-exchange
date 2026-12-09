"use client";

import { FileCode2, Gift } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

export function Avatar({ url, username }: { url: string | null; username: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <span className="avatar" aria-hidden="true">
    {url && failed !== url ? <Image src={url} width={48} height={48} alt="" onError={() => setFailed(url)} />
      : username.slice(0, 2).toUpperCase()}
  </span>;
}

export function Cover({ url }: { url: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  return url && failed !== url
    ? <Image className="article-cover" src={url} width={880} height={267} sizes="(max-width: 660px) 100vw, 880px" alt="" onError={() => setFailed(url)} />
    : <div className="article-cover article-fallback" aria-hidden="true"><FileCode2 size={40} /></div>;
}

export function SharePreview({ url }: { url: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return failed === url
    ? <div className="share-preview share-preview-fallback" aria-label="Share card preview unavailable"><Gift size={38} /></div>
    : <Image className="share-preview" src={url} width={1200} height={630} alt="Preview of your personalized share card"
      unoptimized onError={() => setFailed(url)} />;
}
