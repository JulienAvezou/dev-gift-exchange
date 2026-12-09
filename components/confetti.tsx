"use client";

import { useEffect } from "react";

export async function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const { default: confetti } = await import("canvas-confetti");
    await confetti({
      particleCount: 85, spread: 82, origin: { y: .62 }, startVelocity: 31, ticks: 165,
      colors: ["#5a51e5", "#aaa9fb", "#ffcb59", "#e6e7ff", "#6ac497"],
      disableForReducedMotion: true,
    });
  } catch { /* Celebration is optional. */ }
}

export function ConfirmationConfetti() {
  useEffect(() => {
    const timer = window.setTimeout(() => void celebrate(), 250);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
