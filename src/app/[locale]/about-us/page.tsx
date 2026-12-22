import { Metadata } from 'next';
import { getTranslations } from "next-intl/server";
import { Microscope } from "lucide-react";
import AlternativeNavbar from "@/components/nav/AlternativeNavbar";
import { NewLabFooter } from "@/components/footer/NewLabFooter";
import OurStory from "@/components/OurStory";
import AboutHeroSlider from "@/components/about/AboutHeroSlider";
import { AboutPageResponse } from "@/types/api";
import { siteBaseUrl } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";

import { fetchSeoMetadata } from "@/lib/seo";

export async function generateMetadata({ params: { locale } }: { params: { locale: string } }): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "about" });
  const seo = await fetchSeoMetadata("about-us", locale);
  const url = `${siteBaseUrl}/${locale}/about-us`;
  
  return {
    title: (locale === 'ar' ? seo?.title_ar : seo?.title_en) || t("meta.title", { fallback: locale === 'ar' ? 'من نحن | نيو لاب' : 'About Us | New Lab' }),
    description: (locale === 'ar' ? seo?.description_ar : seo?.description_en) || t("meta.description", { fallback: locale === 'ar' ? 'تعرف على مختبر نيو لاب التخصصي' : 'Learn about New Lab Specialized' }),
    keywords: (locale === 'ar' ? seo?.keywords_ar : seo?.keywords_en),
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: (locale === 'ar' ? seo?.title_ar : seo?.title_en) || t("meta.title", { fallback: locale === 'ar' ? 'من نحن | نيو لاب' : 'About Us | New Lab' }),
      description: (locale === 'ar' ? seo?.description_ar : seo?.description_en) || t("meta.description", { fallback: locale === 'ar' ? 'تعرف على مختبر نيو لاب التخصصي' : 'Learn about New Lab Specialized' }),
      url,
      images: seo?.og_image ? [{ url: seo.og_image }] : [],
    }
  };
}

async function getAboutData(locale: string): Promise<AboutPageResponse['message']['data'] | null> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;

    const res = await fetch(`${apiUrl}/api/method/newlab_site.api.get_about_page`, {
      next: { revalidate: 60 },
      headers: {
        'Accept-Language': locale,
      }
    });
    
    if (!res.ok) throw new Error("Failed to fetch about data");
    
    const data: AboutPageResponse = await res.json();
    if (data.message?.status === "success") {
      return data.message.data;
    }
    return null;
  } catch (error) {
    console.error("About API Fetch Error:", error);
    return null;
  }
}

export default async function AboutPage({ params: { locale } }: { params: { locale: string } }) {
  const t = await getTranslations({ locale, namespace: "about" });
  const isRTL = locale === "ar";
  
  const aboutData = await getAboutData(locale);
  
  if (!aboutData) {
    // Return a skeleton structure
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
         <AlternativeNavbar />
         <main>
           <section className="relative h-[400px] w-full bg-[#1a658d] dark:bg-slate-800 animate-pulse" />
           <section className="py-24 max-w-7xl mx-auto px-6">
              <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded animate-pulse mb-8" />
              <div className="space-y-4">
                 <div className="h-4 w-full bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
                 <div className="h-4 w-5/6 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
                 <div className="h-4 w-4/6 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              </div>
           </section>
         </main>
         <NewLabFooter />
      </div>
    );
  }

  const aboutJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: (isRTL ? aboutData.seo?.title_ar : aboutData.seo?.title_en) || t("meta.title", { fallback: isRTL ? 'من نحن | نيو لاب' : 'About Us | New Lab' }),
    description: (isRTL ? aboutData.seo?.description_ar : aboutData.seo?.description_en) || t("meta.description", { fallback: isRTL ? 'تعرف على مختبر نيو لاب التخصصي' : 'Learn about New Lab Specialized' }),
    url: `${siteBaseUrl}/${locale}/about-us`
  };

  const heroSlides = aboutData.hero_slides || aboutData.hero?.slides || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <JsonLd data={aboutJsonLd} />
      <AlternativeNavbar />
      
      <main>
        {/* Modern Animated Hero Banner Slider */}
        <AboutHeroSlider
          slides={heroSlides}
          fallbackHero={aboutData.hero}
          isRTL={isRTL}
        />

        {/* Story Section */}
        <OurStory data={aboutData.story} founder={aboutData.founder || aboutData.story?.founder} />

        {/* CTA Section */}
        <section className="relative overflow-hidden bg-[#1a658d] py-24">
          <div className="absolute inset-0 opacity-10">
            <Microscope className="h-full w-full -translate-x-1/4 translate-y-1/4 transform" />
          </div>
          <div className="relative mx-auto max-w-7xl px-6 lg:px-8 text-center">
            <h2 className="mb-8 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {isRTL ? aboutData.cta.titleAr : aboutData.cta.title}
            </h2>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <a 
                href={aboutData.cta.bookLink || "/book"}
                className="rounded-xl bg-white px-8 py-3.5 text-base font-semibold text-black shadow-lg transition-all hover:bg-slate-100"
              >
                {isRTL ? aboutData.cta.bookButtonAr : aboutData.cta.bookButton}
              </a>
              <a 
                href={aboutData.cta.exploreLink || "/tests"}
                className="rounded-xl border-2 border-white/20 px-8 py-3.5 text-base font-semibold text-white transition-all hover:bg-white/10"
              >
                {isRTL ? aboutData.cta.exploreButtonAr : aboutData.cta.exploreButton}
              </a>
            </div>
          </div>
        </section>
      </main>
      
      <NewLabFooter />
    </div>
  );
}
