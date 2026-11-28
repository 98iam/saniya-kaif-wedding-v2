import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface ScrollSequenceCanvasProps {
  /** Base folder path under /public, e.g. "/frames/nikah" */
  basePath: string;
  frameCount: number;
  /** CSS selector or ref for the scroll container driving this sequence */
  triggerRef: React.RefObject<HTMLDivElement | null>;
  /** Called as frames preload (0..1) */
  onLoadProgress?: (progress: number) => void;
  /** Optional imperative progress override (e.g. initial open animation) */
  minFrame?: number;
}

export const ScrollSequenceCanvas: React.FC<ScrollSequenceCanvasProps> = ({
  basePath,
  frameCount,
  triggerRef,
  onLoadProgress,
  minFrame = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const frameObj = useRef({ frame: minFrame });

  useEffect(() => {
    const canvas = canvasRef.current;
    const triggerEl = triggerRef.current;
    if (!canvas || !triggerEl) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let loaded = 0;
    let destroyed = false;
    const imgs: (HTMLImageElement | null)[] = new Array(frameCount).fill(null);

    const findNearestReady = (index: number): HTMLImageElement | null => {
      const clamped = Math.max(0, Math.min(frameCount - 1, Math.round(index)));
      const direct = imgs[clamped];
      if (direct && direct.complete && direct.naturalWidth > 0) return direct;
      for (let offset = 1; offset < frameCount; offset++) {
        if (clamped - offset >= 0) {
          const prev = imgs[clamped - offset];
          if (prev && prev.complete && prev.naturalWidth > 0) return prev;
        }
        if (clamped + offset < frameCount) {
          const next = imgs[clamped + offset];
          if (next && next.complete && next.naturalWidth > 0) return next;
        }
      }
      return null;
    };

    const drawFrame = (index: number) => {
      const img = findNearestReady(index);
      if (!img) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Draw image with CSS object-fit: cover math
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const canvasRatio = canvas.width / canvas.height;
      let drawW = canvas.width;
      let drawH = canvas.height;
      let offsetX = 0;
      let offsetY = 0;

      if (canvasRatio > imgRatio) {
        drawW = canvas.width;
        drawH = canvas.width / imgRatio;
        offsetY = (canvas.height - drawH) / 2;
      } else {
        drawH = canvas.height;
        drawW = canvas.height * imgRatio;
        offsetX = (canvas.width - drawW) / 2;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    };

    // Load keyframes first, then fill all remaining frames with bounded concurrency (8)
    const order: number[] = [];
    for (let i = 0; i < frameCount; i += 6) order.push(i);
    for (let i = 0; i < frameCount; i++) {
      if (i % 6 !== 0) order.push(i);
    }

    let cursor = 0;
    const pump = () => {
      if (destroyed || cursor >= order.length) return;
      const i = order[cursor++];
      const img = new Image();
      const num = String(i + 1).padStart(4, "0");
      img.src = `${basePath}/frame_${num}.webp`;
      const done = () => {
        if (destroyed) return;
        loaded += 1;
        onLoadProgress?.(loaded / frameCount);
        if (i === 0 || loaded === 1) {
          drawFrame(frameObj.current.frame);
        }
        pump();
      };
      img.onload = done;
      img.onerror = done;
      imgs[i] = img;
    };

    for (let c = 0; c < Math.min(8, order.length); c++) {
      pump();
    }

    imagesRef.current = imgs as HTMLImageElement[];

    const handleResize = () => drawFrame(frameObj.current.frame);
    window.addEventListener("resize", handleResize);

    const tween = gsap.to(frameObj.current, {
      frame: frameCount - 1,
      ease: "none",
      scrollTrigger: {
        trigger: triggerEl,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.35,
      },
      onUpdate: () => {
        drawFrame(frameObj.current.frame);
      },
    });

    return () => {
      destroyed = true;
      window.removeEventListener("resize", handleResize);
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [basePath, frameCount, triggerRef, onLoadProgress]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full block"
      aria-hidden="true"
    />
  );
};
