"use client";
import { useEffect, useState } from "react";
import { ShareLinkButton } from "@/components/ShareLinkSheet";

/** Share button that opens a panel showing the full link at the top. */
export default function ShareButton({ title, text }: { title: string; text: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => { setUrl(window.location.href); }, []);
  if (!url) return null;
  return <span className="inline-flex gap-2">
    <ShareLinkButton label="Share" title="Share this link" url={url} text={text} />
  </span>;
}
