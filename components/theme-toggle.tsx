"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const current = root.dataset.theme ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("dev-gift-theme", next); } catch { /* Keep the current page theme. */ }
  }

  return <button className="theme-toggle" type="button" onClick={toggle} aria-label="Toggle light or dark theme" title="Toggle theme">
    <Moon className="moon" size={17} aria-hidden="true" />
    <Sun className="sun" size={17} aria-hidden="true" />
  </button>;
}
