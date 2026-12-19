"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

export function Carousel({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [limits, setLimits] = useState({ first: true, last: true });
  const update = useCallback(() => {
    const element = ref.current;
    if (element) setLimits({ first: element.scrollLeft <= 2, last: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, [update]);
  function move(direction: 1 | -1) {
    const element = ref.current;
    if (!element) return;
    const card = element.firstElementChild;
    const gap = parseFloat(window.getComputedStyle(element).columnGap) || 0;
    const distance = (card?.getBoundingClientRect().width ?? element.clientWidth) + gap;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({ left: direction * distance, behavior: motion ? "instant" : "smooth" });
  }
  return (
    <div className="carousel">
      {(!limits.first || !limits.last) && <div className="carousel-actions">
        <button type="button" className="icon-button" aria-label={`Previous ${label}`} aria-controls={id}
          disabled={limits.first} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className="icon-button" aria-label={`Next ${label}`} aria-controls={id}
          disabled={limits.last} onClick={() => move(1)}><ChevronRight size={18} /></button>
      </div>}
      <div className="carousel-track" aria-label={label} role="region" id={id} ref={ref} onScroll={update}>
        {children}
      </div>
    </div>
  );
}
