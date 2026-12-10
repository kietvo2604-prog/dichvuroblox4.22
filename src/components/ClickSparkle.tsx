import { useEffect, useCallback } from "react";

const ClickSparkle = () => {
  const handlePointerDown = useCallback((e: PointerEvent) => {
    if (!e.isTrusted) return;

    const ring = document.createElement("span");
    ring.style.position = "fixed";
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    ring.style.width = "12px";
    ring.style.height = "12px";
    ring.style.marginLeft = "-6px";
    ring.style.marginTop = "-6px";
    ring.style.borderRadius = "9999px";
    ring.style.border = "2px solid hsl(var(--primary))";
    ring.style.pointerEvents = "none";
    ring.style.zIndex = "99999";
    ring.style.opacity = "0.9";
    ring.style.transition = "transform 240ms ease-out, opacity 240ms ease-out";
    ring.style.transform = "scale(0.5)";

    document.documentElement.appendChild(ring);

    requestAnimationFrame(() => {
      ring.style.transform = "scale(1.5)";
      ring.style.opacity = "0";
    });

    window.setTimeout(() => {
      ring.remove();
    }, 260);
  }, []);

  useEffect(() => {
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [handlePointerDown]);

  return null;
};

export default ClickSparkle;
