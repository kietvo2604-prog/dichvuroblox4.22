import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

const ThemeToggle = () => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const syncTheme = () => setIsDark(document.documentElement.classList.contains("dark"));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return (
    <span
      className="w-9 h-9 rounded-full bg-muted border border-border flex items-center justify-center"
      role="img"
      aria-label={`Giao diện shop: ${isDark ? "tối" : "sáng"}`}
      title={`Giao diện shop: ${isDark ? "tối" : "sáng"}`}
    >
      {isDark ? <Sun className="w-4 h-4 text-neon-orange" aria-hidden="true" /> : <Moon className="w-4 h-4 text-foreground" aria-hidden="true" />}
    </span>
  );
};

export default ThemeToggle;
