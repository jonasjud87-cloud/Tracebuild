"use client";
import { useEffect, useRef } from "react";

// Scrollbalken in Markenfarben und ein Punkt statt Mauszeiger (nur solange diese Seite offen ist)
const CSS = `
html { scrollbar-color: #8a7a64 #141414; }
.zeiger { position: fixed; top: 0; left: 0; z-index: 9999; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: #ccc3b3; mix-blend-mode: difference; pointer-events: none; opacity: 0; transition: scale .2s ease, opacity .2s ease; }
.zeiger[data-on] { opacity: 1; }
.zeiger[data-link] { scale: 2; }
@media (pointer: fine) { html.punkt, html.punkt * { cursor: none !important; } }
@media not (pointer: fine) { .zeiger { display: none; } }
`;

export default function Zeiger() {
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const el = dot.current!;
    const root = document.documentElement;
    const move = (e: PointerEvent) => {
      root.classList.add("punkt");
      el.dataset.on = "1";
      el.style.translate = `${e.clientX}px ${e.clientY}px`; // nicht transform: scale wuerde die Position mitskalieren
      if ((e.target as Element).closest("a, button")) el.dataset.link = "1";
      else delete el.dataset.link;
    };
    const out = () => delete el.dataset.on;
    window.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", out);
    return () => {
      window.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", out);
      root.classList.remove("punkt");
    };
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div ref={dot} className="zeiger" aria-hidden="true" />
    </>
  );
}
