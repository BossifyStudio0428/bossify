import { useState } from "react";

/** The Bossify walkthrough on YouTube (used on the landing page and the Guide). */
export const DEMO_YOUTUBE_ID = "F5rSEN9R0mg";

/**
 * Click-to-play YouTube video. Until the play button is pressed only the
 * thumbnail image loads -- no YouTube player, no YouTube cookies -- so it
 * costs nothing on pages people open often. Plays via youtube-nocookie.
 */
export function YouTubeVideo({ id = DEMO_YOUTUBE_ID, title, className = "" }: { id?: string; title: string; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const [thumb, setThumb] = useState(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`);
  return (
    <div
      className={`relative w-full overflow-hidden rounded-[22px] border ${className}`}
      style={{ aspectRatio: "16 / 9", borderColor: "#E1DCEC", background: "#1C0F38", boxShadow: "0 30px 60px -30px rgba(28,15,56,0.55)" }}
    >
      {playing ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label={title} className="group absolute inset-0 h-full w-full">
          <img
            src={thumb}
            alt=""
            loading="lazy"
            onError={() => setThumb(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`)}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(28,15,56,0.05) 40%, rgba(28,15,56,0.45))" }} />
          <span
            className="absolute left-1/2 top-1/2 flex h-16 w-16 sm:h-20 sm:w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-transform group-hover:scale-105"
            style={{ background: "#FF3B5C", boxShadow: "0 14px 34px -8px rgba(255,59,92,0.7)" }}
          >
            <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7 sm:h-8 sm:w-8" fill="#FFFFFF" aria-hidden="true">
              <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
