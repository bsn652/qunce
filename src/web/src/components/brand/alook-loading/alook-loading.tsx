// Modified by Qunce for localized loading states and reduced motion.
"use client";
import { useAtom, useCreateAtom } from "@tanstack/react-store";
import { useEffect, useRef } from "react";
import { useLocale } from "@/i18n/locale";
import { AnimatedAlookLogo } from "../animated-alook-logo";
import { LoadingFrame } from "./loading-frame";
import { DURATION, REDUCED_MOTION_FRAME } from "./motion";
export type AlookLoadingProps = {
  size?: number;
  paused?: boolean;
  label?: string;
  className?: string;
};
export const AlookLoading = (props: AlookLoadingProps) => {
  const { label, t } = useLocale();
  const description = props.label ? label(props.label) : t("Loading");
  if (process.env.NEXT_PUBLIC_QUNCE_LOCAL !== "1") {
    return <UpstreamLoading {...props} label={description} />;
  }
  const size = props.size ?? 96;
  return (
    <span role="status" aria-label={description} className={props.className}
      style={{ display: "inline-grid", placeItems: "center", width: size, height: size, flexShrink: 0 }}>
      <span aria-hidden="true" className={props.paused ? "size-2/3" : "size-2/3 motion-safe:animate-pulse"}>
        <AnimatedAlookLogo className="size-full" />
      </span>
    </span>
  );
};

const UpstreamLoading = ({
  size = 96,
  paused = false,
  label = "Loading",
  className,
}: AlookLoadingProps) => {
  const element = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const [frame, setFrame] = useAtom(useCreateAtom(0));
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    let last: number | undefined;
    let request = 0;
    const tick = (now: number) => {
      if (last !== undefined) elapsed.current += now - last;
      last = now;
      setFrame(Math.floor((elapsed.current * 60) / 1000) % DURATION);
      request = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(request);
      last = undefined;
      if (media.matches) setFrame(REDUCED_MOTION_FRAME);
      else if (!paused && visible && !document.hidden)
        request = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    if (element.current) observer.observe(element.current);
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused, setFrame]);
  return (
    <span
      ref={element}
      role="status"
      aria-label={label}
      className={className}
      style={{
        display: "inline-block",
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "block",
          position: "absolute",
          width: 1080,
          height: 1080,
          transform: `scale(${size / 1080})`,
          transformOrigin: "top left",
        }}
      >
        <LoadingFrame frame={frame} />
      </span>
    </span>
  );
};
