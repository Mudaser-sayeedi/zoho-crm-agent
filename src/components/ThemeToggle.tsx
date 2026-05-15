"use client";

import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="w-8 h-8" />;

  const cycle =
    theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
  const Icon = theme === "light" ? Sun : theme === "system" ? Monitor : Moon;
  const label = `Switch to ${cycle} mode`;

  return (
    <button
      onClick={() => setTheme(cycle)}
      title={label}
      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-all duration-200"
    >
      <Icon size={15} />
    </button>
  );
}
