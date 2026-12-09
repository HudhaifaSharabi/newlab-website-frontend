"use client";

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Clock, AlertCircle, Filter, X } from 'lucide-react';
import clsx from 'clsx';
import { Container } from '@/components/ui/Container';
import Pagination from '@/components/ui/Pagination';
import AlternativeNavbar from '@/components/nav/AlternativeNavbar';
import { NewLabFooter } from '@/components/footer/NewLabFooter';
import { TestCategoryData, TestItemData } from '@/types/api';

const ITEMS_PER_PAGE = 24;

interface TestDirectoryClientProps {
  initialCategories: TestCategoryData[];
  initialTests: TestItemData[];
}

export default function TestDirectoryClient({ initialCategories, initialTests }: TestDirectoryClientProps) {
  const t = useTranslations('testDirectory');
  const locale = useLocale();
  const isRTL = locale === 'ar';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const resultsSectionRef = useRef<HTMLElement>(null);

  // Filter tests based on search and category
  const filteredTests = useMemo(() => {
    const trimmedQuery = searchQuery.trim();
    const searchLower = trimmedQuery.toLowerCase();

    return initialTests.filter(test => {
      // @ts-ignore - Handle Frappe snake_case dynamically
      const catId = test.categoryId || test.category_id || test.category || '';
      // @ts-ignore
      const tName = test.name || test.test_name || '';
      // @ts-ignore
      const tNameAr = test.nameAr || test.name_ar || test.test_name_ar || '';
      // @ts-ignore
      const tCode = test.code || test.test_code || test.item_code || '';

      const matchesCategory = selectedCategory === 'all' || catId === selectedCategory;
      const matchesSearch = trimmedQuery === '' ||
        tName.toLowerCase().includes(searchLower) ||
        tNameAr.includes(trimmedQuery) ||
        tCode.toLowerCase().includes(searchLower);

      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, selectedCategory, initialTests]);

  // Reset to page 1 whenever filters or search change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredTests.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filteredTests.length);

  const paginatedTests = useMemo(
    () => filteredTests.slice(startIndex, endIndex),
    [filteredTests, startIndex, endIndex]
  );

  const handleCategoryChange = (category: string) => {
    if (category === selectedCategory) return;
    setSelectedCategory(category);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (resultsSectionRef.current) {
      const top = resultsSectionRef.current.getBoundingClientRect().top + window.scrollY - 210;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };
  
  return (
    <>
      <AlternativeNavbar />
      <main className="min-h-screen bg-white dark:bg-[#1a658d]">
      {/* Header Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-50 to-white dark:from-slate-900 dark:to-slate-800 pt-28 pb-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(26,101,141,0.08),transparent_50%)]" />
        
        <Container>
          <div className="relative z-10 mx-auto max-w-4xl text-center">
            <h1 className="mb-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white md:text-5xl">
              {t('title')}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 md:text-lg">
              {t('subtitle')}
            </p>
          </div>
        </Container>
      </section>
      
      {/* Sticky Search & Category Filters Bar */}
      <section className="sticky top-[70px] z-40 border-y border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-lg dark:border-slate-700/80 dark:bg-slate-900/95">
        <Container>
          <div className="flex flex-col gap-3 py-3.5">
            {/* Compact Sticky Search Bar */}
            <div className="relative mx-auto w-full max-w-2xl">
              <div className="pointer-events-none absolute inset-y-0 flex items-center px-3.5" style={{ [isRTL ? 'right' : 'left']: 0 }}>
                <Search className="h-4 w-4 text-slate-400" />
              </div>
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={clsx(
                  'w-full rounded-xl border border-slate-200 bg-slate-50/80 px-11 py-2.5 text-sm sm:text-base text-slate-900 placeholder-slate-400 transition-all duration-200',
                  'focus:border-[#1a658d] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#1a658d]/10',
                  'dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-400 dark:focus:bg-slate-800',
                  isRTL ? 'text-right' : 'text-left'
                )}
                dir={isRTL ? 'rtl' : 'ltr'}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isRTL ? 'مسح البحث' : 'Clear search'}
                  className="absolute inset-y-0 flex items-center px-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  style={{ [isRTL ? 'left' : 'right']: 0 }}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Category Filters */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-0.5 scrollbar-hide">
              <Filter className="h-4 w-4 flex-shrink-0 text-slate-400" />
              <div className={clsx('flex gap-2', isRTL && 'flex-row')}>
                {initialCategories.map((category) => (
                  <button
                    type="button"
                    key={category.id}
                    onClick={() => handleCategoryChange(category.id)}
                    className={clsx(
                      'flex-shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-200',
                      selectedCategory === category.id
                        ? 'bg-[#1a658d] text-white shadow-md shadow-[#1a658d]/25'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    )}
                  >
                    {isRTL ? category.nameAr : category.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>
      
      {/* Test Grid */}
      <section ref={resultsSectionRef} className="py-12 sm:py-16">
        <Container>
          {filteredTests.length === 0 ? (
            <div className="py-20 text-center">
              <AlertCircle className="mx-auto mb-4 h-16 w-16 text-slate-300 dark:text-slate-600" />
              <p className="text-xl text-slate-500 dark:text-slate-400">{t('noResults')}</p>
            </div>
          ) : (
            <>
              <div className="mb-8 flex flex-col items-center justify-between gap-2 sm:flex-row">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {isRTL
                    ? `عرض ${startIndex + 1} - ${endIndex} من أصل ${filteredTests.length} فحص`
                    : `Showing ${startIndex + 1} - ${endIndex} of ${filteredTests.length} tests`}
                </p>
                {totalPages > 1 && (
                  <p className="text-xs font-medium text-slate-400 dark:text-slate-400">
                    {isRTL
                      ? `الصفحة ${safePage} من ${totalPages}`
                      : `Page ${safePage} of ${totalPages}`}
                  </p>
                )}
              </div>
              
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {paginatedTests.map((test, index) => (
                  <div
                    key={test.id || `${safePage}-${index}`}
                    className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-slate-700 dark:bg-slate-800"
                  >
                    {/* Test Header */}
                    <div className="mb-4">
                      <h3 className="mb-1 text-xl font-bold text-[#1a658d] dark:text-[#4a9fd8]">
                        {/* @ts-ignore */}
                        {isRTL ? (test.nameAr || test.name_ar || test.test_name_ar || '') : (test.name || test.test_name || '')}
                      </h3>
                      {/* @ts-ignore */}
                      <p className="text-sm text-slate-500 dark:text-slate-400">{test.code || test.item_code || test.test_code || ''}</p>
                    </div>
                    
                    {/* Description */}
                    <p className="mb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                      {/* @ts-ignore */}
                      {isRTL ? (test.descriptionAr || test.description_ar || '') : (test.description || test.description_en || '')}
                    </p>
                    
                    {/* Badges */}
                    <div className={clsx('mb-4 flex flex-wrap gap-2', isRTL && 'flex-row-reverse')}>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                        <Clock className="h-3 w-3" />
                        {/* @ts-ignore */}
                        {isRTL ? (test.turnaroundTimeAr || test.turnaround_time_ar || '') : (test.turnaroundTime || test.turnaround_time || '')}
                      </span>
                      <span
                        className={clsx(
                          'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium',
                          // @ts-ignore
                          (test.requiresFasting || test.requires_fasting)
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                            : 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                        )}
                      >
                        <AlertCircle className="h-3 w-3" />
                        {/* @ts-ignore */}
                        {t((test.requiresFasting || test.requires_fasting) ? 'badges.fasting' : 'badges.noFasting')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <Pagination
                currentPage={safePage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </Container>
      </section>
    </main>
  
    <NewLabFooter />
    </>
  );
}
