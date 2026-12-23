"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { useLocale } from "next-intl";
import { useTheme } from "next-themes";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import clsx from "clsx";
import {
  ArrowDown,
  ArrowUpLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FlaskConical,
  Percent,
  Scale,
  Search,
  Tag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import AlternativeNavbar from "@/components/nav/AlternativeNavbar";
import { NewLabFooter } from "@/components/footer/NewLabFooter";
import { PackageCategory, PackageItem, PackagesData } from "@/types/api";

gsap.registerPlugin(ScrollTrigger);

const Packages3DScene = dynamic(() => import("./Packages3DScene"), {
  ssr: false,
  loading: () => null,
});

interface PackagesPageClientProps {
  initialData: PackagesData | null;
}

/** Smooth 3D Mouse-Tilt Wrapper */
function TiltCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    gsap.to(el, {
      rotateY: x * 6,
      rotateX: -y * 6,
      transformPerspective: 1100,
      duration: 0.35,
      ease: "power2.out",
    });
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    gsap.to(el, {
      rotateY: 0,
      rotateX: 0,
      duration: 0.6,
      ease: "elastic.out(1, 0.55)",
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transformStyle: "preserve-3d" }}
      className={className}
    >
      {children}
    </div>
  );
}

const OFFER_AUTOPLAY_MS = 6000;

export default function PackagesPageClient({
  initialData,
}: PackagesPageClientProps) {
  const locale = useLocale();
  const isRTL = locale === "ar";
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";

  const rootRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const effectiveData = initialData;

  const items: PackageItem[] = useMemo(
    () => effectiveData?.items || [],
    [effectiveData]
  );

  // Separate Offers vs Packages
  const offersList = useMemo(
    () =>
      items.filter(
        (p) =>
          p.is_offer ||
          Boolean(
            p.discount_badge_ar ||
            p.discount_badge_en ||
            p.original_price_ar ||
            p.original_price_en
          )
      ),
    [items]
  );

  const featuredShowcaseList = useMemo(
    () =>
      offersList.length > 0
        ? offersList
        : items.slice(0, Math.min(3, items.length)),
    [offersList, items]
  );

  const [activeOfferIdx, setActiveOfferIdx] = useState(0);
  const [offerPaused, setOfferPaused] = useState(false);
  const totalOffers = featuredShowcaseList.length;
  const activeOffer =
    featuredShowcaseList[activeOfferIdx] || featuredShowcaseList[0] || null;

  const nextOffer = useCallback(() => {
    if (totalOffers <= 1) return;
    setActiveOfferIdx((prev) => (prev + 1) % totalOffers);
  }, [totalOffers]);

  const prevOffer = useCallback(() => {
    if (totalOffers <= 1) return;
    setActiveOfferIdx((prev) => (prev - 1 + totalOffers) % totalOffers);
  }, [totalOffers]);

  useEffect(() => {
    if (totalOffers <= 1 || offerPaused) return;
    const id = setInterval(nextOffer, OFFER_AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [totalOffers, offerPaused, nextOffer]);

  const categories: PackageCategory[] = useMemo(() => {
    const base: PackageCategory[] = [
      { id: "all", name_ar: "جميع الباقات", name_en: "All Packages" },
    ];
    if (offersList.length > 0) {
      base.push({
        id: "__offers__",
        name_ar: "العروض الخاصة",
        name_en: "Special Offers",
      });
    }
    if (effectiveData?.categories && effectiveData.categories.length > 0) {
      effectiveData.categories.forEach((cat) => {
        if (cat.id && !base.some((b) => b.id === cat.id)) base.push(cat);
      });
    } else {
      items.forEach((pkg) => {
        const catId = pkg.category_id || pkg.category_en || pkg.category_ar;
        if (catId && !base.some((b) => b.id === catId)) {
          base.push({
            id: catId,
            name_ar: pkg.category_ar || pkg.category_en || catId,
            name_en: pkg.category_en || pkg.category_ar || catId,
          });
        }
      });
    }
    return base;
  }, [effectiveData, items, offersList.length]);

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerPackage, setDrawerPackage] = useState<PackageItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((pkg) => {
      const isOffer = Boolean(
        pkg.is_offer ||
        pkg.discount_badge_ar ||
        pkg.discount_badge_en ||
        pkg.original_price_ar ||
        pkg.original_price_en
      );
      const matchesCat =
        selectedCategory === "all"
          ? true
          : selectedCategory === "__offers__"
            ? isOffer
            : (pkg.category_id || pkg.category_en || pkg.category_ar) ===
            selectedCategory;

      if (!matchesCat) return false;
      if (!q) return true;
      const haystack = [
        pkg.name_ar,
        pkg.name_en,
        pkg.description_ar,
        pkg.description_en,
        ...(pkg.features_ar || []),
        ...(pkg.features_en || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, selectedCategory, searchQuery]);

  const comparedPackages = useMemo(
    () => items.filter((p) => compareIds.includes(p.id)),
    [items, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  // GSAP Animations: Masked Kinetic Hero + SVG Drawing
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
      tl.fromTo(
        ".hero-mask-line",
        { yPercent: 115, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.95, stagger: 0.1 }
      ).fromTo(
        ".hero-fade-in",
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, stagger: 0.08 },
        "-=0.5"
      );

      const pulsePath = rootRef.current?.querySelector(
        ".hero-svg-draw"
      ) as SVGPathElement | null;
      if (pulsePath) {
        const len = pulsePath.getTotalLength();
        gsap.set(pulsePath, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(pulsePath, {
          strokeDashoffset: 0,
          duration: 1.5,
          ease: "power2.inOut",
          delay: 0.2,
        });
      }

      const scrollPaths = rootRef.current?.querySelectorAll(".scroll-svg-draw");
      scrollPaths?.forEach((node) => {
        const path = node as SVGPathElement;
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: path,
            start: "top 88%",
            end: "top 45%",
            scrub: 0.6,
          },
        });
      });
    },
    { scope: rootRef }
  );

  // Smooth GSAP Drawer animation
  useEffect(() => {
    if (drawerPackage && drawerRef.current) {
      gsap.fromTo(
        drawerRef.current,
        { xPercent: isRTL ? -100 : 100 },
        { xPercent: 0, duration: 0.45, ease: "power3.out" }
      );
      gsap.fromTo(
        drawerRef.current.querySelectorAll(".drawer-test-row"),
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.35,
          stagger: 0.025,
          delay: 0.12,
          ease: "power2.out",
        }
      );
    }
    document.body.style.overflow = drawerPackage || isCompareOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerPackage, isCompareOpen, isRTL]);

  const ArrowIcon = isRTL ? ArrowUpLeft : ArrowUpRight;

  const getBookHref = (pkg: PackageItem) => {
    const label = isRTL ? pkg.name_ar || pkg.name_en : pkg.name_en || pkg.name_ar;
    const price = isRTL ? pkg.price_ar || pkg.price_en : pkg.price_en || pkg.price_ar;
    const features = (isRTL ? pkg.features_ar : pkg.features_en) || [];
    const params = new URLSearchParams();
    params.set("package", label);
    if (pkg.id) params.set("packageId", pkg.id);
    if (price) params.set("price", price);
    if (pkg.is_offer) params.set("isOffer", "1");
    if (features.length > 0) {
      params.set("tests", JSON.stringify(features));
    }
    return `/${locale}/book?${params.toString()}`;
  };

  return (
    <div
      ref={rootRef}
      dir={isRTL ? "rtl" : "ltr"}
      className="min-h-screen bg-[#f5f7fa] text-slate-950 selection:bg-[#1a658d] selection:text-white dark:bg-[#060b14] dark:text-slate-100"
    >
      <AlternativeNavbar />

      <main className="overflow-x-clip">
        {/* ================================================================
            1. FULL-VIEWPORT HERO STAGE — 3D MOUSE-REACTIVE DNA + KINETIC TEXT
        ================================================================ */}
        <section className="relative min-h-[100svh] w-full flex items-center pt-24 pb-16 border-b border-slate-200/80 dark:border-slate-800/80">
          {/* Interactive 3D DNA Canvas */}
          <div
            className={clsx(
              "pointer-events-none absolute inset-y-0 w-full lg:w-[56%] opacity-35 lg:opacity-100",
              isRTL ? "left-0" : "right-0"
            )}
          >
            <Packages3DScene isDark={isDark} />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[1440px] px-6 sm:px-10 lg:px-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
              <div className="lg:col-span-6">
                <h1 className="text-5xl font-black leading-[1.12] tracking-tight sm:text-6xl lg:text-[78px]">
                  <span className="block overflow-hidden pb-2">
                    <span className="hero-mask-line block text-slate-950 dark:text-white">
                      {isRTL ? "باقات وعروض " : "Diagnostic Panels"}
                    </span>
                  </span>
                  <span className="block overflow-hidden pb-2">
                    <span className="hero-mask-line block text-[#1a658d] dark:text-sky-400">
                      {isRTL ? " تشخيصية" : "& Exclusive Offers"}
                    </span>
                  </span>
                </h1>

                <p className="hero-fade-in mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                  {(isRTL ? initialData?.subtitle_ar : initialData?.subtitle_en) ||
                    (isRTL
                      ? "صُمّمت باقاتنا وعروضنا الموسمية لتجمع بين دقة المختبرات التخصصية ووضوح التقارير الطبية مع خيار السحب المنزلي"
                      : "Curated diagnostic panels and seasonal offers uniting clinical precision, consultant review, and home collection")}
                </p>

                {/* Two Distinct Quick Jump Buttons: Offers vs Packages */}
                <div className="hero-fade-in mt-10 flex flex-wrap items-center gap-4">
                  <a
                    href="#offers-stage"
                    className="inline-flex items-center gap-2.5 rounded-full bg-[#b9292f] px-7 py-4 text-sm font-bold text-white shadow-lg shadow-[#b9292f]/25 transition-all duration-300 hover:bg-[#991f24]"
                  >
                    <Percent className="h-4 w-4" />
                    <span>{isRTL ? "العروض الحالية" : "Current Offers"}</span>
                  </a>

                  <a
                    href="#catalog"
                    className="group inline-flex items-center gap-2.5 rounded-full bg-slate-950 px-7 py-4 text-sm font-bold text-white transition-all duration-300 hover:bg-[#1a658d] dark:bg-white dark:text-slate-950 dark:hover:bg-sky-300"
                  >
                    <span>{isRTL ? "استكشف الباقات" : "Explore Packages"}</span>
                    <ArrowDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-1" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. DISTINCT DARK CRIMSON SECTION — العروض الحصرية (OFFERS ONLY)
               Visually unmistakable as a promotional offers carousel!
        ================================================================ */}
        {activeOffer && (
          <section
            id="offers-stage"
            className="relative overflow-hidden bg-[#0a1628] py-20 sm:py-24 text-white"
            onMouseEnter={() => setOfferPaused(true)}
            onMouseLeave={() => setOfferPaused(false)}
          >
            {/* Warm crimson & deep blue promotional ambiance */}
            <div className="pointer-events-none absolute -top-24 start-0 h-80 w-80 rounded-full bg-[#b9292f]/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 end-0 h-80 w-80 rounded-full bg-[#1a658d]/25 blur-3xl" />

            <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
              {/* Clear Visual Section Header + Arrows */}
              <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
                    {isRTL ? "العروض الحصرية" : "Exclusive Offers"}
                  </h2>
                  {totalOffers > 1 && (
                    <p className="mt-1 text-sm text-slate-300">
                      {isRTL
                        ? `عرض ${activeOfferIdx + 1} من ${totalOffers} عروض متاحة حالياً`
                        : `Offer ${activeOfferIdx + 1} of ${totalOffers} available now`}
                    </p>
                  )}
                </div>

                {/* Big Unmistakable Carousel Controls */}
                {totalOffers > 1 && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={isRTL ? nextOffer : prevOffer}
                      aria-label={isRTL ? "العرض التالي" : "Previous Offer"}
                      className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-all hover:bg-[#b9292f] hover:border-[#b9292f]"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={isRTL ? prevOffer : nextOffer}
                      aria-label={isRTL ? "العرض السابق" : "Next Offer"}
                      className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-all hover:bg-[#b9292f] hover:border-[#b9292f]"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Main Offer Voucher / Ticket Card — unmistakable promotional design */}
              <div
                key={activeOffer.id || activeOfferIdx}
                className="relative overflow-hidden rounded-[28px] border border-white/15 bg-[#10223b] shadow-[0_28px_70px_rgba(0,0,0,0.45)]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Offer Details Side (7 cols) */}
                  <div className="relative flex flex-col justify-between p-7 sm:p-10 lg:col-span-7">
                    <div>
                      {/* Top Promotional Strip */}
                      <div className="mb-5 flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#b9292f] px-4 py-1.5 text-xs font-black text-white shadow-lg shadow-[#b9292f]/30">
                          <Tag className="h-3.5 w-3.5" />
                          <span>
                            {(isRTL
                              ? activeOffer.discount_badge_ar
                              : activeOffer.discount_badge_en) ||
                              (isRTL ? "عرض لفترة محدودة" : "LIMITED TIME OFFER")}
                          </span>
                        </span>
                      </div>

                      {/* Optional Offer Image Banner */}
                      {activeOffer.image && (
                        <div className="relative mb-6 h-48 w-full overflow-hidden rounded-2xl bg-[#081322]">
                          <Image
                            src={activeOffer.image}
                            alt={isRTL ? activeOffer.name_ar : activeOffer.name_en}
                            fill
                            className="object-cover"
                            sizes="(max-width: 1024px) 100vw, 55vw"
                          />
                        </div>
                      )}

                      <h3 className="text-2xl sm:text-4xl font-black leading-tight text-white">
                        {isRTL ? activeOffer.name_ar : activeOffer.name_en}
                      </h3>

                      {(isRTL
                        ? activeOffer.description_ar
                        : activeOffer.description_en) && (
                          <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-300">
                            {isRTL
                              ? activeOffer.description_ar
                              : activeOffer.description_en}
                          </p>
                        )}

                      {/* Included Tests Preview */}
                      <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {(isRTL
                          ? activeOffer.features_ar
                          : activeOffer.features_en
                        )
                          ?.slice(0, 6)
                          .map((feat, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2.5 text-sm text-slate-200"
                            >
                              <Check className="mt-0.5 h-4 w-4 flex-none text-[#ef4444]" />
                              <span>{feat}</span>
                            </div>
                          ))}
                      </div>
                    </div>

                    <div className="mt-7 pt-5 border-t border-white/10 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => setDrawerPackage(activeOffer)}
                        className="text-xs font-extrabold text-sky-300 underline-offset-4 hover:underline"
                      >
                        {isRTL ? "عرض كافة التفاصيل" : "View full details"}
                      </button>
                    </div>
                  </div>

                  {/* Voucher Price & Discount Stub Side (5 cols) with Ticket Notches & Dashed Line */}
                  <div className="relative flex flex-col items-center justify-center border-t-2 lg:border-t-0 lg:border-s-2 border-dashed border-white/25 bg-gradient-to-br from-[#b9292f] via-[#a32026] to-[#7c151a] p-8 sm:p-10 text-center text-white lg:col-span-5">
                    {/* Ticket Semicircular Cutout Notches */}
                    <div className="hidden lg:block pointer-events-none absolute -top-5 -start-5 h-10 w-10 rounded-full bg-[#0a1628]" />
                    <div className="hidden lg:block pointer-events-none absolute -bottom-5 -start-5 h-10 w-10 rounded-full bg-[#0a1628]" />

                    {/* Decorative Watermark % */}
                    <Percent className="pointer-events-none absolute end-4 bottom-4 h-36 w-36 text-white/[0.07]" />

                    <div className="relative z-10 w-full max-w-xs">
                      <span className="inline-block rounded-full bg-black/20 px-4 py-1 text-xs font-extrabold tracking-wide text-white/95">
                        {isRTL ? "سعر العرض الخاص" : "SPECIAL OFFER PRICE"}
                      </span>

                      {/* Original Price Strikethrough — crisp and clearly readable */}
                      {(isRTL
                        ? activeOffer.original_price_ar
                        : activeOffer.original_price_en) && (
                          <div className="mt-5 flex items-center justify-center gap-2 text-base font-bold text-white/85">
                            <span className="text-sm font-semibold text-white/75">
                              {isRTL ? "بدلاً من" : "Was"}
                            </span>
                            <span className="text-xl font-bold text-white/90 line-through decoration-white/75 decoration-[1.5px]">
                              {isRTL
                                ? activeOffer.original_price_ar
                                : activeOffer.original_price_en}
                            </span>
                          </div>
                        )}

                      {/* Current Offer Price */}
                      <div className="mt-3 text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-sm">
                        {isRTL ? activeOffer.price_ar : activeOffer.price_en}
                      </div>

                      <div className="mt-7 flex flex-col gap-3">
                        <Link
                          href={getBookHref(activeOffer)}
                          className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-white px-7 py-4 text-sm font-black text-[#991f24] shadow-xl transition-all hover:bg-slate-100 hover:scale-[1.02]"
                        >
                          <span>
                            {isRTL ? "احجز العرض الآن" : "Claim Offer Now"}
                          </span>
                          <ArrowIcon className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Clear Visual Multi-Offer Switcher Cards Underneath (immediately shows all 3 offers!) */}
              {totalOffers > 1 && (
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {featuredShowcaseList.map((offer, idx) => {
                    const isActive = idx === activeOfferIdx;
                    return (
                      <button
                        key={offer.id || idx}
                        type="button"
                        onClick={() => setActiveOfferIdx(idx)}
                        className={clsx(
                          "relative overflow-hidden rounded-2xl border p-4 text-start transition-all",
                          isActive
                            ? "border-[#b9292f] bg-white/10 shadow-lg"
                            : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={clsx(
                              "inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-black",
                              isActive
                                ? "bg-[#b9292f] text-white"
                                : "bg-white/10 text-slate-300"
                            )}
                          >
                            {idx + 1}
                          </span>
                          <div className="flex items-baseline gap-2">
                            {(isRTL
                              ? offer.original_price_ar
                              : offer.original_price_en) && (
                                <span className="text-[11px] text-slate-400 line-through">
                                  {isRTL
                                    ? offer.original_price_ar
                                    : offer.original_price_en}
                                </span>
                              )}
                            <span className="text-xs font-extrabold text-sky-300">
                              {isRTL ? offer.price_ar : offer.price_en}
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 truncate text-sm font-bold text-white">
                          {isRTL ? offer.name_ar : offer.name_en}
                        </div>

                        {/* Animated active progress line */}
                        {isActive && (
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
                            <div
                              key={`offer-bar-${activeOfferIdx}-${offerPaused}`}
                              className="h-full bg-[#b9292f]"
                              style={{
                                width: offerPaused ? "100%" : undefined,
                                animation: offerPaused
                                  ? "none"
                                  : `offerBar ${OFFER_AUTOPLAY_MS}ms linear forwards`,
                              }}
                            />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ================================================================
            3. BRIGHT CLINICAL PACKAGES CATALOG — الباقات (PACKAGES)
               High-contrast clean white/alabaster canvas vs dark Offers above
        ================================================================ */}
        <section id="catalog" className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            {/* Clear Packages Header */}
            <div className="mb-10">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <h2 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl dark:text-white">
                  {isRTL ? "باقات الفحوصات الطبية" : "Medical Checkup Packages"}
                </h2>

                {/* Minimalist Search Input */}
                <div className="relative w-full lg:w-80">
                  <Search
                    className={clsx(
                      "pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400",
                      isRTL ? "right-0" : "left-0"
                    )}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isRTL
                        ? "ابحث باسم الباقة أو الفحص..."
                        : "Search package or test..."
                    }
                    className={clsx(
                      "w-full border-b-2 border-slate-200 bg-transparent py-2.5 text-sm font-medium text-slate-900 placeholder-slate-400 transition-colors focus:border-[#1a658d] focus:outline-none dark:border-slate-800 dark:text-white",
                      isRTL ? "pr-7 pl-7 text-right" : "pl-7 pr-7 text-left"
                    )}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className={clsx(
                        "absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white",
                        isRTL ? "left-0" : "right-0"
                      )}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Scroll-Drawn SVG Divider */}
              <svg
                viewBox="0 0 1200 10"
                fill="none"
                className="mt-7 h-2.5 w-full"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  className="scroll-svg-draw"
                  d="M 0 5 L 1200 5"
                  stroke="#1a658d"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                />
              </svg>

              {/* Category Tabs (only shown when more than 1 category exists) */}
              {categories.length > 1 && (
                <div className="mt-6 flex items-center gap-6 overflow-x-auto pb-2 scrollbar-hide">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={clsx(
                          "relative flex-shrink-0 pb-2 text-sm font-bold transition-colors",
                          active
                            ? "text-slate-950 dark:text-white"
                            : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        )}
                      >
                        <span>{isRTL ? cat.name_ar : cat.name_en}</span>
                        <span
                          className={clsx(
                            "absolute inset-x-0 bottom-0 h-[2px] transition-all duration-300",
                            active
                              ? cat.id === "__offers__"
                                ? "bg-[#b9292f] scale-x-100"
                                : "bg-[#1a658d] scale-x-100"
                              : "scale-x-0 bg-transparent"
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Clean Clinical 3D-Tilt Packages Grid */}
            {filteredItems.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white py-20 text-center dark:border-slate-800 dark:bg-slate-900">
                <FlaskConical className="mx-auto mb-4 h-10 w-10 text-slate-300 dark:text-slate-600" />
                <p className="text-base font-bold text-slate-600 dark:text-slate-300">
                  {isRTL
                    ? "لا توجد باقات مطابقة حالياً"
                    : "No matching packages found"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {filteredItems.map((pkg, idx) => {
                  const features =
                    (isRTL ? pkg.features_ar : pkg.features_en) || [];
                  const name = isRTL ? pkg.name_ar : pkg.name_en;
                  const description = isRTL
                    ? pkg.description_ar
                    : pkg.description_en;
                  const price = isRTL ? pkg.price_ar : pkg.price_en;
                  const originalPrice = isRTL
                    ? pkg.original_price_ar
                    : pkg.original_price_en;
                  const discountBadge = isRTL
                    ? pkg.discount_badge_ar
                    : pkg.discount_badge_en;
                  const turnaround = isRTL
                    ? pkg.turnaround_time_ar
                    : pkg.turnaround_time_en;
                  const isCompared = compareIds.includes(pkg.id);

                  return (
                    <TiltCard key={pkg.id || idx} className="h-full">
                      <article className="group relative flex h-full flex-col overflow-hidden rounded-[26px] border border-slate-200/90 bg-white text-slate-950 shadow-[0_12px_36px_rgba(15,23,42,0.05)] transition-shadow duration-500 hover:shadow-[0_24px_60px_rgba(26,101,141,0.14)] dark:border-slate-800 dark:bg-[#0d1524] dark:text-white">
                        {/* Optional Photo Header — rendered only when backend provides an image */}
                        {pkg.image && (
                          <div className="relative h-52 w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                            <Image
                              src={pkg.image}
                              alt={name}
                              fill
                              className="object-cover transition-transform duration-700 group-hover:scale-105"
                              sizes="(max-width: 768px) 100vw, 50vw"
                            />
                            {discountBadge && (
                              <span className="absolute top-4 start-4 rounded-full bg-[#b9292f] px-3 py-1 text-xs font-extrabold text-white shadow-md">
                                {discountBadge}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Content Body */}
                        <div className="flex flex-1 flex-col p-7">
                          {/* Top Action Row (Discount + Compare) */}
                          <div className="mb-4 flex items-center justify-between gap-2">
                            {!pkg.image && discountBadge ? (
                              <span className="rounded-full bg-[#b9292f] px-3 py-1 text-xs font-extrabold text-white">
                                {discountBadge}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1a658d]/10 px-3 py-1 text-xs font-bold text-[#1a658d] dark:bg-sky-500/15 dark:text-sky-300">
                                <FlaskConical className="h-3.5 w-3.5" />
                                {isRTL ? "باقة فحوصات" : "Medical Package"}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleCompare(pkg.id)}
                              disabled={!isCompared && compareIds.length >= 3}
                              className={clsx(
                                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all disabled:opacity-40",
                                isCompared
                                  ? "bg-[#1a658d] text-white"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                              )}
                            >
                              <Scale className="h-3 w-3" />
                              <span>{isRTL ? "قارن" : "Compare"}</span>
                            </button>
                          </div>

                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h3 className="text-xl sm:text-2xl font-black leading-snug">
                                {name}
                              </h3>
                              {description && (
                                <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-2 dark:text-slate-400">
                                  {description}
                                </p>
                              )}
                            </div>

                            <div className="text-end shrink-0">
                              <div className="text-2xl sm:text-3xl font-black tracking-tight text-[#1a658d] dark:text-sky-400">
                                {price}
                              </div>
                              {originalPrice && (
                                <div className="text-xs font-semibold text-slate-400 line-through">
                                  {originalPrice}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Specs Row */}
                          <div className="mt-5 flex flex-wrap items-center gap-4 border-y border-slate-100 py-3 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1.5">
                              <FlaskConical className="h-3.5 w-3.5 text-[#1a658d] dark:text-sky-400" />
                              {isRTL
                                ? `${features.length} فحصاً`
                                : `${features.length} Tests`}
                            </span>
                            {typeof pkg.requires_fasting === "boolean" && (
                              <span className="inline-flex items-center gap-1.5">
                                <UtensilsCrossed className="h-3.5 w-3.5 text-[#1a658d] dark:text-sky-400" />
                                {pkg.requires_fasting
                                  ? isRTL
                                    ? "يتطلب صيام"
                                    : "Fasting"
                                  : isRTL
                                    ? "بدون صيام"
                                    : "No Fasting"}
                              </span>
                            )}
                            {turnaround && (
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-[#1a658d] dark:text-sky-400" />
                                {turnaround}
                              </span>
                            )}
                          </div>

                          {/* Top 4 Biomarkers */}
                          <ul className="mt-5 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                            {features.slice(0, 4).map((feat, fIdx) => (
                              <li
                                key={fIdx}
                                className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"
                              >
                                <Check className="mt-0.5 h-4 w-4 flex-none text-[#1a658d] dark:text-sky-400" />
                                <span className="leading-snug">{feat}</span>
                              </li>
                            ))}
                          </ul>

                          {/* Footer Actions */}
                          <div className="mt-7 flex items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              onClick={() => setDrawerPackage(pkg)}
                              className="text-xs font-extrabold text-[#1a658d] underline-offset-4 hover:underline dark:text-sky-400"
                            >
                              {isRTL
                                ? `استعراض كل الفحوصات (${features.length})`
                                : `Inspect all ${features.length} tests`}
                            </button>

                            <Link
                              href={getBookHref(pkg)}
                              className="inline-flex items-center gap-2 rounded-full bg-[#1a658d] px-6 py-3 text-xs font-extrabold text-white transition-all hover:bg-[#144f6e]"
                            >
                              <span>{isRTL ? "احجز الباقة" : "Book Package"}</span>
                              <ArrowIcon className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      </article>
                    </TiltCard>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* ================================================================
          4. GSAP SLIDE-OVER DETAILS DRAWER
      ================================================================ */}
      {drawerPackage && (
        <div
          className="fixed inset-0 z-[120] flex justify-end bg-slate-950/65 backdrop-blur-md"
          onClick={() => setDrawerPackage(null)}
        >
          <div
            ref={drawerRef}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-[#0b1322]"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-7 py-6 dark:border-slate-800">
              <h3 className="text-2xl font-black text-slate-950 dark:text-white">
                {isRTL ? drawerPackage.name_ar : drawerPackage.name_en}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerPackage(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-950 hover:text-white dark:border-slate-700 dark:hover:bg-white dark:hover:text-slate-950"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6">
              {drawerPackage.image && (
                <div className="relative h-52 w-full overflow-hidden rounded-2xl">
                  <Image
                    src={drawerPackage.image}
                    alt={isRTL ? drawerPackage.name_ar : drawerPackage.name_en}
                    fill
                    className="object-cover"
                    sizes="576px"
                  />
                </div>
              )}

              <div className="flex items-baseline justify-between border-b border-slate-200 pb-5 dark:border-slate-800">
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-black text-[#1a658d] dark:text-sky-400">
                    {isRTL ? drawerPackage.price_ar : drawerPackage.price_en}
                  </span>
                  {(isRTL
                    ? drawerPackage.original_price_ar
                    : drawerPackage.original_price_en) && (
                      <span className="text-base text-slate-400 line-through">
                        {isRTL
                          ? drawerPackage.original_price_ar
                          : drawerPackage.original_price_en}
                      </span>
                    )}
                </div>
                {(isRTL
                  ? drawerPackage.discount_badge_ar
                  : drawerPackage.discount_badge_en) && (
                    <span className="rounded-full bg-[#b9292f] px-3.5 py-1 text-xs font-extrabold text-white">
                      {isRTL
                        ? drawerPackage.discount_badge_ar
                        : drawerPackage.discount_badge_en}
                    </span>
                  )}
              </div>

              {(isRTL
                ? drawerPackage.preparation_ar
                : drawerPackage.preparation_en) && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                    <strong className="block mb-1">
                      {isRTL ? "شروط التحضير:" : "Preparation:"}
                    </strong>
                    {isRTL
                      ? drawerPackage.preparation_ar
                      : drawerPackage.preparation_en}
                  </div>
                )}

              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {(
                  (isRTL
                    ? drawerPackage.features_ar
                    : drawerPackage.features_en) || []
                ).map((feat, idx) => (
                  <li
                    key={idx}
                    className="drawer-test-row flex items-center gap-4 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    <span className="font-mono text-xs font-bold text-[#1a658d] dark:text-sky-400">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-200 p-6 dark:border-slate-800">
              <Link
                href={getBookHref(drawerPackage)}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b9292f] py-4 text-sm font-extrabold text-white transition-colors hover:bg-[#991f24]"
              >
                <span>{isRTL ? "احجز الباقة الآن" : "Book This Package"}</span>
                <ArrowIcon className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================
          5. FLOATING COMPARE BAR & MODAL
      ================================================================ */}
      {comparedPackages.length > 0 && (
        <div className="fixed bottom-6 inset-x-0 z-[110] flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-4 rounded-full border border-white/15 bg-slate-950/95 px-6 py-3 text-white shadow-2xl backdrop-blur-xl">
            <span className="text-xs font-bold">
              {isRTL
                ? `${comparedPackages.length} باقات للمقارنة`
                : `${comparedPackages.length} Selected`}
            </span>
            <button
              type="button"
              disabled={comparedPackages.length < 2}
              onClick={() => setIsCompareOpen(true)}
              className="rounded-full bg-[#1a658d] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-sky-600 disabled:opacity-40"
            >
              {isRTL ? "مقارنة" : "Compare"}
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs text-slate-400 hover:text-white"
            >
              {isRTL ? "إلغاء" : "Clear"}
            </button>
          </div>
        </div>
      )}

      {isCompareOpen && comparedPackages.length >= 2 && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
          onClick={() => setIsCompareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-[#0b1322]"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-7 py-5 dark:border-slate-800">
              <h3 className="text-lg font-black">
                {isRTL ? "مقارنة الباقات" : "Compare Packages"}
              </h3>
              <button
                type="button"
                onClick={() => setIsCompareOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto p-7">
              <div
                className="grid gap-5"
                style={{
                  gridTemplateColumns: `repeat(${comparedPackages.length}, minmax(220px, 1fr))`,
                }}
              >
                {comparedPackages.map((pkg) => {
                  const feats =
                    (isRTL ? pkg.features_ar : pkg.features_en) || [];
                  return (
                    <div
                      key={pkg.id}
                      className="flex flex-col rounded-2xl border border-slate-200 p-5 dark:border-slate-800"
                    >
                      <div className="text-lg font-black">
                        {isRTL ? pkg.name_ar : pkg.name_en}
                      </div>
                      <div className="mt-2 text-2xl font-black text-[#1a658d] dark:text-sky-400">
                        {isRTL ? pkg.price_ar : pkg.price_en}
                      </div>
                      <ul className="mt-4 flex-1 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                        {feats.map((f, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                          >
                            <Check className="mt-0.5 h-3.5 w-3.5 flex-none text-[#1a658d]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                      <Link
                        href={getBookHref(pkg)}
                        className="mt-5 inline-flex items-center justify-center rounded-full bg-[#b9292f] py-2.5 text-xs font-bold text-white"
                      >
                        {isRTL ? "احجز الآن" : "Book Now"}
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes offerBar {
          from {
            width: 0%;
          }
          to {
            width: 100%;
          }
        }
      `}</style>

      <NewLabFooter />
    </div>
  );
}
