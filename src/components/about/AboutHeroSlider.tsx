"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AboutHeroData, AboutHeroSlide } from "@/types/api";

interface AboutHeroSliderProps {
  slides?: AboutHeroSlide[];
  fallbackHero?: AboutHeroData;
  isRTL: boolean;
}

const AUTO_PLAY_MS = 5500;

export default function AboutHeroSlider({
  slides,
  fallbackHero,
  isRTL,
}: AboutHeroSliderProps) {
  // Build normalized slide list (uses child table slides if present, otherwise falls back to legacy single hero)
  const normalizedSlides: AboutHeroSlide[] =
    slides && slides.length > 0
      ? slides
      : fallbackHero
      ? [
          {
            badge: fallbackHero.badge,
            badgeAr: fallbackHero.badgeAr,
            title: fallbackHero.title,
            titleAr: fallbackHero.titleAr,
            subtitle: fallbackHero.subtitle,
            subtitleAr: fallbackHero.subtitleAr,
            image: fallbackHero.image,
          },
        ]
      : [];

  const [current, setCurrent] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const total = normalizedSlides.length;

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setCurrent((prev) => (prev + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setCurrent((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    const timer = setInterval(goNext, AUTO_PLAY_MS);
    return () => clearInterval(timer);
  }, [total, isPaused, goNext]);

  if (total === 0) {
    return (
      <section className="relative h-[420px] sm:h-[480px] w-full bg-[#1a658d] dark:bg-slate-900 animate-pulse" />
    );
  }

  const activeSlide = normalizedSlides[current] || normalizedSlides[0];
  const badge = isRTL ? activeSlide.badgeAr || activeSlide.badge : activeSlide.badge || activeSlide.badgeAr;
  const title = isRTL ? activeSlide.titleAr || activeSlide.title : activeSlide.title || activeSlide.titleAr;
  const subtitle = isRTL
    ? activeSlide.subtitleAr || activeSlide.subtitle
    : activeSlide.subtitle || activeSlide.subtitleAr;

  return (
    <section
      className="relative h-[430px] sm:h-[500px] w-full overflow-hidden bg-slate-950 select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-roledescription="carousel"
    >
      {/* Background Slides with Smooth Cross-Fade & Subtle Ken Burns Zoom */}
      {normalizedSlides.map((slide, idx) => {
        const isActive = idx === current;
        return (
          <div
            key={`${slide.image}-${idx}`}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-all duration-1000 ease-out ${
              isActive
                ? "opacity-100 scale-100 z-0"
                : "opacity-0 scale-105 pointer-events-none z-0"
            }`}
          >
            {slide.image ? (
              <Image
                src={slide.image}
                alt={(isRTL ? slide.titleAr : slide.title) || "New Lab"}
                fill
                className="object-cover"
                priority={idx === 0}
                sizes="100vw"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] via-[#1a658d] to-[#124663]" />
            )}
          </div>
        );
      })}

      {/* Modern Layered Gradient Overlays */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-slate-950/90 via-slate-900/55 to-slate-950/35" />
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_40%,rgba(26,101,141,0.22),transparent_65%)]" />

      {/* Active Slide Content */}
      <div className="relative z-20 flex h-full items-center justify-center px-6 pt-14 pb-10">
        <div
          key={current}
          className="mx-auto max-w-4xl text-center animate-[heroFadeUp_0.65s_ease-out_both]"
        >
          {badge && (
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs sm:text-sm font-bold tracking-wide text-sky-100 backdrop-blur-md shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#b9292f]" />
              {badge}
            </span>
          )}

          {title && (
            <h1 className="mb-4 text-3xl font-black leading-tight tracking-tight text-white drop-shadow-md sm:text-5xl md:text-6xl">
              {title}
            </h1>
          )}

          {subtitle && (
            <p className="mx-auto max-w-2xl text-base leading-relaxed text-slate-200/95 sm:text-lg md:text-xl">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Navigation Arrows (only when multiple slides exist) */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={isRTL ? goNext : goPrev}
            aria-label={isRTL ? "الشريحة التالية" : "Previous Slide"}
            className="absolute left-4 sm:left-6 top-1/2 z-30 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 focus:outline-none"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={isRTL ? goPrev : goNext}
            aria-label={isRTL ? "الشريحة السابقة" : "Next Slide"}
            className="absolute right-4 sm:right-6 top-1/2 z-30 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 focus:outline-none"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Bottom Controls: Modern Pill Indicators + Counter */}
          <div className="absolute bottom-5 inset-x-0 z-30 flex items-center justify-center gap-4 px-6">
            <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 py-2 backdrop-blur-md">
              {normalizedSlides.map((_, idx) => {
                const isActive = idx === current;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrent(idx)}
                    aria-label={`${isRTL ? "الشريحة" : "Slide"} ${idx + 1}`}
                    className={`relative h-2 overflow-hidden rounded-full transition-all duration-300 ${
                      isActive ? "w-9 bg-white/30" : "w-2 bg-white/45 hover:bg-white/75"
                    }`}
                  >
                    {isActive && (
                      <span
                        key={`progress-${current}-${isPaused}`}
                        className="absolute inset-y-0 left-0 rounded-full bg-[#b9292f]"
                        style={{
                          width: isPaused ? "100%" : undefined,
                          animation: isPaused
                            ? "none"
                            : `heroProgress ${AUTO_PLAY_MS}ms linear forwards`,
                        }}
                      />
                    )}
                  </button>
                );
              })}

              <span
                dir="ltr"
                className="ms-2 font-mono text-[11px] font-bold text-white/80"
              >
                {String(current + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
            </div>
          </div>
        </>
      )}

      <style jsx>{`
        @keyframes heroFadeUp {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes heroProgress {
          from {
            width: 0%;
          }
          to {
            width: 100%;
          }
        }
      `}</style>
    </section>
  );
}
