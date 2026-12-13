"use client";
import { useEffect, useState, type AnchorHTMLAttributes } from "react";

// Auf architect.tracebuild.ch ist "/" die Architect-Seite, die Firmenseite liegt auf der Hauptdomain
export function useCompanyOrigin() {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    if (window.location.hostname === "architect.tracebuild.ch") setOrigin("https://www.tracebuild.ch");
  }, []);
  return origin;
}

export function HomeLink(props: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const origin = useCompanyOrigin();
  return <a {...props} href={`${origin}/`} />;
}
