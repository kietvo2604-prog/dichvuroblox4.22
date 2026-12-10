import { useEffect, useCallback } from "react";

const ClickSparkle = () => {
  const handlePointerDown = useCallback((e: PointerEvent) => {
    if (!e.isTrusted) return;

    const ring = document.createElement("span");
    ring.style.position = "fixed";
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    ring.style.width = "14px";
    ring.style.height = "14px";
    ring.style.borderRadius = "9999px";
    ring.style.border = "2px solid hsl(var(--primary))";
    ring.style.transform = "translate(-50%, -50%) scale(0.5)";
    ring.style.opacity = "0.9";
    ring.style.pointerEvents = "none";
    ring.style.zIndex = "99999";
    ring.style.transition = "transform 280ms ease-out, opacity 280ms ease-out";

    document.body.appendChild(ring);

    requestAnimationFrame(() => {
      ring.style.transform = "translate(-50%, -50%) scale(1.6)";
      ring.style.opacity = "0";
    });

    window.setTimeout(() => {
      ring.remove();
    }, 300);
  }, []);

  useEffect(() => {
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [handlePointerDown]);

  return null;
};

export default ClickSparkle;
