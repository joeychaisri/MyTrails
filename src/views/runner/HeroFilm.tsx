import { useEffect, useRef, useState } from "react";

// Full-bleed hero film (Pong Yaeng Trail footage supplied by the organizer,
// trimmed to a silent loop without the burned-in logo / end card).
// Files live in public/hero-film/: <name>.mp4 + <name>-mobile.mp4 (9:16 crop)
// with matching .webp posters. Reduced-motion and Save-Data visitors get the
// poster only; the video pauses while scrolled out of view.

type Connection = EventTarget & { saveData?: boolean };

const MOBILE = "(max-width: 700px)";
const STILL = "(prefers-reduced-motion: reduce)";

function preferences() {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return {
    mobile: window.matchMedia(MOBILE).matches,
    still: window.matchMedia(STILL).matches || Boolean(connection?.saveData),
  };
}

export const heroFilmUrl = (file: string) => `${import.meta.env.BASE_URL}hero-film/${file}`;

export default function HeroFilm({ name = "pyt-hero", style }: { name?: string; style?: React.CSSProperties }) {
  const [{ mobile, still }, set] = useState(preferences);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const queries = [window.matchMedia(MOBILE), window.matchMedia(STILL)];
    const sync = () => set(preferences());
    queries.forEach((q) => q.addEventListener("change", sync));
    return () => queries.forEach((q) => q.removeEventListener("change", sync));
  }, []);

  const base = heroFilmUrl(name + (mobile ? "-mobile" : ""));

  useEffect(() => {
    const video = ref.current;
    if (!video || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.05 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [base, still]);

  const fill: React.CSSProperties = {
    position: "absolute", inset: 0, width: "100%", height: "100%",
    objectFit: "cover", display: "block", ...style,
  };

  return still ? (
    <img src={base + ".webp"} alt="" aria-hidden="true" style={fill} />
  ) : (
    <video
      ref={ref} key={base} src={base + ".mp4"} poster={base + ".webp"}
      autoPlay muted loop playsInline disablePictureInPicture preload="auto"
      aria-hidden="true" style={fill}
    />
  );
}
