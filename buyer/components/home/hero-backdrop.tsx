import { HeroSpotlight } from "@/components/home/hero-spotlight"
import { PropertyImage } from "@/components/property/property-image"
import { HERO_IMAGE } from "@/lib/site-content"

/** Fixed positions, so server and client render the same sparkles. */
const SPARKLES = [
  { left: "8%", top: "22%", size: 4, delay: "0s" },
  { left: "16%", top: "64%", size: 3, delay: "1.4s" },
  { left: "24%", top: "38%", size: 2, delay: "2.6s" },
  { left: "33%", top: "14%", size: 3, delay: "0.8s" },
  { left: "57%", top: "10%", size: 4, delay: "1.9s" },
  { left: "72%", top: "30%", size: 2, delay: "2.2s" },
  { left: "81%", top: "56%", size: 4, delay: "1.1s" },
  { left: "90%", top: "18%", size: 3, delay: "2.9s" },
  { left: "4%", top: "88%", size: 3, delay: "3.4s" },
]

/** Gold dust that drifts up from the bottom of the hero. */
const EMBERS = [
  { left: "6%", size: 3, duration: "13s", delay: "0s", drift: "30px" },
  { left: "14%", size: 2, duration: "10s", delay: "4s", drift: "-20px" },
  { left: "22%", size: 4, duration: "16s", delay: "2s", drift: "40px" },
  { left: "31%", size: 2, duration: "11s", delay: "7s", drift: "-30px" },
  { left: "39%", size: 3, duration: "14s", delay: "1s", drift: "20px" },
  { left: "47%", size: 2, duration: "12s", delay: "9s", drift: "-40px" },
  { left: "55%", size: 3, duration: "15s", delay: "3s", drift: "30px" },
  { left: "63%", size: 2, duration: "10s", delay: "6s", drift: "-24px" },
  { left: "71%", size: 4, duration: "17s", delay: "0.5s", drift: "36px" },
  { left: "79%", size: 2, duration: "12s", delay: "5s", drift: "-30px" },
  { left: "87%", size: 3, duration: "14s", delay: "8s", drift: "24px" },
  { left: "95%", size: 2, duration: "11s", delay: "2.5s", drift: "-36px" },
]

/** A cone of gold light hanging from the top edge and swaying slowly. */
function Beam({
  className,
  duration,
  delay,
}: {
  className: string
  duration: string
  delay: string
}) {
  return (
    <div
      className={`absolute -top-24 h-[125%] w-[30rem] origin-top blur-2xl motion-safe:animate-beam ${className}`}
      style={{ animationDuration: duration, animationDelay: delay }}
    >
      <div className="size-full bg-gradient-to-b from-gold/25 via-gold/[0.06] to-transparent [clip-path:polygon(46%_0,54%_0,100%_100%,0_100%)]" />
    </div>
  )
}

/** The hero's layered onyx-and-gold background: photo, light, grid, rings and gold dust. */
export function HeroBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <PropertyImage
        src={HERO_IMAGE}
        alt=""
        eager
        className="absolute inset-0 size-full opacity-30 grayscale motion-safe:animate-ken-burns"
      />
      {/* Warm the photo, then sink it into onyx toward the bottom. */}
      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/20 via-transparent to-amber-700/10 mix-blend-color" />
      <div className="absolute inset-0 bg-gradient-to-b from-onyx/70 via-onyx/70 to-onyx" />
      <div className="absolute inset-0 gold-grid" />

      {/* Art-deco rings turning slowly behind the headline. */}
      <div className="absolute top-[38%] left-1/2 size-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-gold/15 motion-safe:animate-orbit sm:size-[56rem]" />
      <div
        className="absolute top-[38%] left-1/2 size-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/10 motion-safe:animate-orbit sm:size-[40rem]"
        style={{ animationDirection: "reverse", animationDuration: "60s" }}
      >
        {/* A bead of light riding the ring. */}
        <span className="absolute top-1/2 -left-1 size-2 rounded-full bg-gold shadow-[0_0_16px_4px] shadow-gold/70" />
      </div>

      {/* Swaying beams of light and drifting gold glows. */}
      <Beam className="left-[18%]" duration="16s" delay="0s" />
      <Beam className="right-[14%]" duration="12s" delay="-6s" />
      <div className="absolute -top-56 -right-40 size-[38rem] rounded-full bg-gold/25 blur-[120px] motion-safe:animate-aurora" />
      <div className="absolute top-1/3 -left-56 size-[32rem] rounded-full bg-amber-600/20 blur-[120px] motion-safe:animate-aurora-slow" />
      <div className="absolute -bottom-40 left-1/2 h-72 w-[60rem] -translate-x-1/2 rounded-full bg-gold/10 blur-[100px]" />

      <HeroSpotlight />

      {SPARKLES.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-gold opacity-60 shadow-[0_0_12px_3px] shadow-gold/60 motion-safe:animate-twinkle"
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            animationDelay: s.delay,
          }}
        />
      ))}

      {EMBERS.map((e, i) => (
        <span
          key={i}
          className="absolute -bottom-2 hidden rounded-full bg-gold shadow-[0_0_10px_2px] shadow-gold/60 motion-safe:block motion-safe:animate-ember"
          style={
            {
              left: e.left,
              width: e.size,
              height: e.size,
              animationDuration: e.duration,
              animationDelay: e.delay,
              "--drift": e.drift,
            } as React.CSSProperties
          }
        />
      ))}

      {/* A gold hairline where the hero meets the band below. */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
    </div>
  )
}
