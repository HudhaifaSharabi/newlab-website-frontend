import { Metadata } from "next";
import { unstable_setRequestLocale } from "next-intl/server";
import { PackagesData, PackagesPageResponse } from "@/types/api";
import { fetchSeoMetadata, siteBaseUrl } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import PackagesPageClient from "@/components/packages/PackagesPageClient";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const seo = await fetchSeoMetadata("packages", locale);
  const url = `${siteBaseUrl}/${locale}/packages`;

  const defaultTitle =
    locale === "ar"
      ? "الباقات والعروض | مختبرات نيولاب التخصصية"
      : "Packages & Offers | New Lab Specialized";
  const defaultDesc =
    locale === "ar"
      ? "اكتشف أحدث باقات الفحوصات الطبية الشاملة والعروض الحصرية في مختبرات نيولاب التخصصية."
      : "Explore comprehensive medical checkup packages and exclusive diagnostic offers at New Lab Specialized.";

  return {
    title: (locale === "ar" ? seo?.title_ar : seo?.title_en) || defaultTitle,
    description:
      (locale === "ar" ? seo?.description_ar : seo?.description_en) || defaultDesc,
    keywords: locale === "ar" ? seo?.keywords_ar : seo?.keywords_en,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: (locale === "ar" ? seo?.title_ar : seo?.title_en) || defaultTitle,
      description:
        (locale === "ar" ? seo?.description_ar : seo?.description_en) || defaultDesc,
      url,
      images: seo?.og_image ? [{ url: seo.og_image }] : [],
    },
  };
}

async function getPackagesPageData(): Promise<PackagesData | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return null;

  try {
    const res = await fetch(
      `${apiUrl}/api/method/newlab_site.api.get_packages_page`,
      { next: { revalidate: 60 } }
    );
    if (res.ok) {
      const json: PackagesPageResponse = await res.json();
      const payload = json?.message?.data || json?.message?.packages;
      if (payload && Array.isArray(payload.items)) {
        return payload;
      }
    }
  } catch (err) {
    console.error("Failed to fetch get_packages_page:", err);
  }

  return null;
}

export default async function PackagesPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  unstable_setRequestLocale(locale);
  const packagesData = await getPackagesPageData();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name:
      locale === "ar"
        ? packagesData?.title_ar || "باقات وعروض مختبرات نيولاب التخصصية"
        : packagesData?.title_en || "New Lab Specialized Packages & Offers",
    url: `${siteBaseUrl}/${locale}/packages`,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <PackagesPageClient initialData={packagesData} />
    </>
  );
}
