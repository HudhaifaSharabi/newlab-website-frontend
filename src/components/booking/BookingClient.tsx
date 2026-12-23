"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  ChevronLeft,
  Check,
  Calendar,
  Clock,
  MapPin,
  Phone,
  User,
  FlaskConical,
  FileText,
  Sparkles,
  Home,
  Copy,
  CheckCircle2,
  PhoneCall,
} from "lucide-react";
import clsx from "clsx";
import AlternativeNavbar from "@/components/nav/AlternativeNavbar";
import { NewLabFooter } from "@/components/footer/NewLabFooter";
import { 
  StepLocation, 
  StepTests, 
  StepSchedule, 
  StepConfirm, 
  type BookingData 
} from "@/components/booking/BookingSteps";
import { BookingSummary } from "@/components/booking/BookingSummary";
import type { TestCategoryData, TestItemData } from '@/types/api';

const compressImage = async (file: File, maxSizeMB: number = 2): Promise<string> => {
  return new Promise((resolve, reject) => {
    // If not an image (e.g., PDF), just convert directly but enforce size limit
    if (!file.type.startsWith('image/')) {
      if (file.size > maxSizeMB * 1024 * 1024) {
        reject(new Error(`File size exceeds ${maxSizeMB}MB limit`));
        return;
      }
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
      return;
    }

    // For images, compress them using Canvas API
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // Max dimensions
        const MAX_WIDTH = 1600;
        const MAX_HEIGHT = 1600;
        
        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        // Output as JPEG with 0.6 quality
        const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        
        // Check size of base64 (roughly 4/3 of byte size overhead)
        const sizeInBytes = Math.round((dataUrl.length * 3) / 4);
        if (sizeInBytes > maxSizeMB * 1024 * 1024) {
             // Fallback to harsher compression
             resolve(canvas.toDataURL('image/jpeg', 0.3));
        } else {
             resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error("Failed to load image for compression"));
    };
    reader.onerror = error => reject(error);
  });
};

export default function BookingClient({
  initialCategories,
  initialTests,
  initialTestId,
  initialTestsParam,
  initialPackageName,
  initialPackageId,
  initialPackagePrice,
  initialIsOffer,
}: {
  initialCategories: TestCategoryData[];
  initialTests: TestItemData[];
  initialTestId?: string;
  initialTestsParam?: string;
  initialPackageName?: string;
  initialPackageId?: string;
  initialPackagePrice?: string;
  initialIsOffer?: boolean;
}) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const isRTL = locale === "ar";
  
  const [currentStep, setCurrentStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Form State
  const [formData, setFormData] = useState<BookingData>(() => {
     const defaultSelectedTests: string[] = [];
     const addUnique = (name: string) => {
       const trimmed = name.trim();
       if (trimmed && !defaultSelectedTests.includes(trimmed)) {
         defaultSelectedTests.push(trimmed);
       }
     };

     const resolveToCatalogName = (raw: string) => {
       const q = raw.trim().toLowerCase();
       if (!q) return "";
       const match = (initialTests || []).find((item) => {
         // @ts-ignore
         const tNameEn = (item.name || item.test_name || "").toLowerCase();
         // @ts-ignore
         const tNameAr = (item.nameAr || item.name_ar || item.test_name_ar || "").toLowerCase();
         // @ts-ignore
         const tCode = (item.code || item.test_code || item.item_code || "").toLowerCase();
         return item.id?.toLowerCase() === q || tCode === q || tNameEn === q || tNameAr === q;
       });
       if (match) {
         // @ts-ignore
         const tNameEn = match.name || match.test_name || "";
         // @ts-ignore
         const tNameAr = match.nameAr || match.name_ar || match.test_name_ar || "";
         return isRTL ? tNameAr || tNameEn : tNameEn || tNameAr;
       }
       return raw.trim();
     };

     // 1. Pre-select all tests when arriving from a Package or Offer
     if (initialTestsParam) {
       let parsedList: string[] = [];
       try {
         const json = JSON.parse(initialTestsParam);
         if (Array.isArray(json)) {
           parsedList = json.map((item) => String(item));
         }
       } catch {
         parsedList = initialTestsParam.split(",").map((s) => s.trim()).filter(Boolean);
       }
       parsedList.forEach((entry) => addUnique(resolveToCatalogName(entry)));
     }

     // 2. Single test pre-selection fallback
     if (defaultSelectedTests.length === 0 && initialTestId && initialTests) {
       addUnique(resolveToCatalogName(initialTestId));
     }

     return {
        name: "",
        phone: "",
        locationType: "home",
        address: "",
        selectedTests: defaultSelectedTests,
        prescriptionFile: null,
        date: "",
        timeSlot: "",
        packageName: initialPackageName || undefined,
        packageId: initialPackageId || undefined,
        packagePrice: initialPackagePrice || undefined,
        isOffer: Boolean(initialIsOffer),
     };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateFormData = (fields: Partial<BookingData>) => {
    setFormData(prev => ({ ...prev, ...fields }));
    // Clear errors when user types
    const newErrors = { ...errors };
    Object.keys(fields).forEach(key => delete newErrors[key]);
    setErrors(newErrors);
  };

  const validateStep = (step: number) => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    if (step === 1) {
      if (!formData.name.trim()) newErrors.name = t("validation.required");
      if (!formData.phone.trim()) newErrors.phone = t("validation.required");
      else if (!formData.phone.startsWith("7")) newErrors.phone = t("validation.invalidPhone");
      if (!formData.address.trim()) newErrors.address = t("validation.required");
    }

    if (step === 2) {
      if (formData.selectedTests.length === 0 && !formData.prescriptionFile) {
        isValid = false; // No visual error, just disable button logic if needed, but here we might want to alert
      }
    }

    if (step === 3) {
      if (!formData.date || !formData.timeSlot) isValid = false;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0 && isValid;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setDirection(1);
      setCurrentStep(prev => Math.min(prev + 1, 4));
    }
  };

  const handleBack = () => {
    setDirection(-1);
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setSubmitError("");

    try {
      let fileBase64 = null;
      let fileName = null;

      if (formData.prescriptionFile) {
        fileName = formData.prescriptionFile.name;
        // Compress and Convert file to base64
        fileBase64 = await compressImage(formData.prescriptionFile as File, 2);
      }

      // Include clear package/offer label so the Frappe dashboard immediately distinguishes package bookings from random tests
      const packageHeaderEntry = formData.packageName
        ? `[${formData.isOffer ? "عرض خاص" : "باقة"}: ${formData.packageName}${formData.packagePrice ? ` - ${formData.packagePrice}` : ""}]`
        : null;

      const selectedTestsForBackend = packageHeaderEntry
        ? [packageHeaderEntry, ...formData.selectedTests]
        : formData.selectedTests;

      const payload = {
        name: formData.name,
        phone: formData.phone,
        locationType: formData.locationType,
        address: formData.address,
        date: formData.date,
        timeSlot: formData.timeSlot,
        bookingType: formData.packageName
          ? formData.isOffer
            ? "offer"
            : "package"
          : "tests",
        packageId: formData.packageId || null,
        packageName: formData.packageName || null,
        packagePrice: formData.packagePrice || null,
        isOffer: Boolean(formData.isOffer),
        selectedTests: selectedTestsForBackend,
        prescriptionFile: fileBase64,
        prescriptionFileName: fileName
      };

      const res = await fetch("/api/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      const isApiSuccess =
        res.ok &&
        (data?.message?.status === "success" ||
          data?.message?.message === "success" ||
          data?.message?.success === true ||
          data?.status === "success");

      if (isApiSuccess) {
        const refId =
          data?.message?.booking_id ||
          data?.message?.id ||
          data?.message?.name ||
          data?.name ||
          null;
        setBookingRef(refId ? String(refId) : null);
        setIsSuccess(true);
        setShowToast(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => setShowToast(false), 6000);
      } else {
        setSubmitError(isRTL ? data.message?.messageAr || "حدث خطأ أثناء الإرسال" : data.message?.message || "An error occurred during submission");
      }
    } catch (error) {
      console.error("Booking Error:", error);
      setSubmitError(isRTL ? "حدث خطأ في الاتصال بالخادم" : "A network error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    { id: 1, label: t("steps.location") },
    { id: 2, label: t("steps.tests") },
    { id: 3, label: t("steps.schedule") },
    { id: 4, label: t("steps.confirm") },
  ];

  // Animation variants
  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 50 : -50,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -50 : 50,
      opacity: 0,
    }),
  };

  const handleCopyRef = () => {
    if (!bookingRef) return;
    navigator.clipboard?.writeText(bookingRef);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  if (isSuccess) {
    const locationLabel =
      formData.locationType === "office"
        ? isRTL
          ? "مكتب / مقر عمل"
          : "Office"
        : isRTL
        ? "منزل"
        : "Home";

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950" dir={isRTL ? "rtl" : "ltr"}>
        <AlternativeNavbar />

        {/* Floating Confirmation Toast */}
        <AnimatePresence>
          {showToast && (
            <motion.div
              initial={{ opacity: 0, y: -24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.96 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="fixed top-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
            >
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white/95 px-4 py-3.5 shadow-xl shadow-emerald-900/10 backdrop-blur-md dark:border-emerald-800/60 dark:bg-slate-900/95">
                <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isRTL ? "تم استلام حجزك بنجاح!" : "Booking received successfully!"}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {isRTL
                      ? "سيتواصل معك فريق نيولاب قريباً لتأكيد الموعد."
                      : "NewLab team will contact you shortly to confirm."}
                  </p>
                </div>
                <button
                  onClick={() => setShowToast(false)}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                  aria-label="Close notification"
                >
                  ✕
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="mx-auto max-w-3xl px-4 pt-32 pb-20 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Top Brand Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-[#1a658d] via-sky-500 to-[#b9292f]" />

            {/* Celebratory Header */}
            <div className="px-6 pt-10 pb-8 text-center sm:px-10">
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
                className="relative mx-auto mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70 dark:bg-emerald-950/60 dark:ring-emerald-900/20"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                  <Check className="h-8 w-8 stroke-[2.75]" />
                </div>
              </motion.div>

              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {t("success.title")}
              </h1>

              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {isRTL ? (
                  <>
                    شكراً لك <span className="font-bold text-[#1a658d] dark:text-sky-300">{formData.name}</span>، تم استلام طلب الزيارة المنزلية بنجاح. سيتواصل معك فريق مختبرات نيولاب قريباً لتأكيد الموعد.
                  </>
                ) : (
                  <>
                    Thank you <span className="font-bold text-[#1a658d] dark:text-sky-300">{formData.name}</span>. Your home visit request has been received, and our NewLab team will contact you shortly to confirm.
                  </>
                )}
              </p>

              {bookingRef && (
                <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800/80">
                  <span className="text-slate-500 dark:text-slate-400">
                    {isRTL ? "رقم المرجع:" : "Reference:"}
                  </span>
                  <span className="font-mono font-bold text-[#1a658d] dark:text-sky-300" dir="ltr">
                    {bookingRef}
                  </span>
                  <button
                    onClick={handleCopyRef}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600 shadow-sm transition hover:text-[#1a658d] dark:bg-slate-700 dark:text-slate-200"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedRef ? (isRTL ? "تم النسخ" : "Copied") : isRTL ? "نسخ" : "Copy"}
                  </button>
                </div>
              )}
            </div>

            {/* Booking Details Receipt */}
            <div className="border-y border-slate-100 bg-slate-50/70 px-6 py-6 dark:border-slate-800 dark:bg-slate-800/40 sm:px-10">
              <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isRTL ? "ملخص تفاصيل الحجز" : "Booking Summary"}
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/70">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[#1a658d]/10 text-[#1a658d] dark:bg-sky-400/15 dark:text-sky-300">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isRTL ? "اسم المريض" : "Patient Name"}
                    </p>
                    <p className="truncate font-semibold text-slate-900 dark:text-white">
                      {formData.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/70">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[#1a658d]/10 text-[#1a658d] dark:bg-sky-400/15 dark:text-sky-300">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isRTL ? "رقم التواصل" : "Phone Number"}
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white" dir="ltr">
                      {formData.phone}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/70">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[#1a658d]/10 text-[#1a658d] dark:bg-sky-400/15 dark:text-sky-300">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isRTL ? "الموعد المحدد" : "Scheduled Date & Time"}
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {formData.date}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[#1a658d] dark:text-sky-300">
                      <Clock className="h-3 w-3" />
                      {formData.timeSlot}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/70">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[#1a658d]/10 text-[#1a658d] dark:bg-sky-400/15 dark:text-sky-300">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isRTL ? `العنوان (${locationLabel})` : `Address (${locationLabel})`}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {formData.address}
                    </p>
                  </div>
                </div>
              </div>

              {/* Selected Package / Tests / Prescription */}
              {(formData.packageName || formData.selectedTests.length > 0 || formData.prescriptionFile) && (
                <div className="mt-4 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/70">
                  {formData.packageName && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#1a658d]/5 px-3.5 py-2.5 dark:bg-sky-950/50">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#1a658d] dark:text-sky-300">
                        <Sparkles className="h-4 w-4 text-[#b9292f]" />
                        <span>
                          {formData.isOffer
                            ? isRTL
                              ? `العرض المختار: ${formData.packageName}`
                              : `Selected Offer: ${formData.packageName}`
                            : isRTL
                            ? `الباقة المختارة: ${formData.packageName}`
                            : `Selected Package: ${formData.packageName}`}
                        </span>
                      </div>
                      {formData.packagePrice && (
                        <span className="rounded-full bg-[#b9292f] px-2.5 py-0.5 text-xs font-bold text-white">
                          {formData.packagePrice}
                        </span>
                      )}
                    </div>
                  )}

                  {formData.selectedTests.length > 0 && (
                    <div>
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <FlaskConical className="h-3.5 w-3.5" />
                        <span>
                          {isRTL
                            ? `الفحوصات المختارة (${formData.selectedTests.length})`
                            : `Selected Tests (${formData.selectedTests.length})`}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {formData.selectedTests.map((testName, idx) => (
                          <span
                            key={idx}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {testName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {formData.prescriptionFile && (
                    <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <FileText className="h-4 w-4" />
                      <span>
                        {isRTL
                          ? `تم إرفاق الوصفة الطبية: ${formData.prescriptionFile.name}`
                          : `Prescription attached: ${formData.prescriptionFile.name}`}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Next Steps & Actions */}
            <div className="px-6 py-7 sm:px-10">
              <div className="mb-7 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-3.5 text-center dark:bg-slate-800/50">
                  <div className="mx-auto mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#1a658d] text-xs font-bold text-white">
                    1
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isRTL ? "استلام الطلب فوراً" : "Request Received"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3.5 text-center dark:bg-slate-800/50">
                  <div className="mx-auto mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#1a658d]/15 text-xs font-bold text-[#1a658d] dark:bg-sky-400/20 dark:text-sky-300">
                    <PhoneCall className="h-3.5 w-3.5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isRTL ? "اتصال فريقنا للتأكيد" : "Confirmation Call"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3.5 text-center dark:bg-slate-800/50">
                  <div className="mx-auto mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#1a658d]/15 text-xs font-bold text-[#1a658d] dark:bg-sky-400/20 dark:text-sky-300">
                    3
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isRTL ? "وصول الفني في الموعد" : "Technician Arrives"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href={`/${locale}`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1a658d] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#1a658d]/20 transition hover:bg-[#145a7a]"
                >
                  <Home className="h-4 w-4" />
                  {isRTL ? "العودة للرئيسية" : "Back to Home"}
                </Link>
                <Link
                  href={`/${locale}/packages`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:border-[#1a658d]/40 hover:text-[#1a658d] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400/40"
                >
                  {isRTL ? "تصفح الباقات والعروض" : "Browse Packages"}
                </Link>
              </div>
            </div>
          </motion.div>
        </main>
        <NewLabFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#1a658d]">
      <AlternativeNavbar />
      
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 mt-24">
        {initialPackageName && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1a658d]/20 bg-[#1a658d]/5 px-5 py-3.5 text-sm dark:border-sky-400/25 dark:bg-slate-900/60">
            <div className="flex items-center gap-2.5 font-bold text-[#1a658d] dark:text-sky-300">
              <Check className="h-4 w-4 flex-none text-[#b9292f]" />
              <span>
                {isRTL
                  ? `الباقة المختارة: ${initialPackageName}`
                  : `Selected Package: ${initialPackageName}`}
              </span>
            </div>
            {formData.selectedTests.length > 0 && (
              <span className="rounded-full bg-[#1a658d] px-3 py-1 text-xs font-bold text-white">
                {isRTL
                  ? `تم تحديد ${formData.selectedTests.length} فحوصات تلقائياً`
                  : `${formData.selectedTests.length} tests pre-selected`}
              </span>
            )}
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Wizard */}
          <div className="lg:col-span-8">
            {/* Progress Bar */}
            <div className="mb-8">
              <div className="relative flex justify-between">
                {/* Connecting Line */}
                <div className="absolute top-1/2 left-0 -z-10 h-0.5 w-full -translate-y-1/2 bg-slate-200 dark:bg-slate-700" />
                <div 
                  className={clsx(
                    "absolute top-1/2 left-0 -z-10 h-0.5 -translate-y-1/2 bg-[#1a658d] transition-all duration-500",
                    isRTL ? "right-0" : "left-0"
                  )}
                  style={{ width: `${((currentStep - 1) / 3) * 100}%` }}
                />

                {steps.map((step) => (
                  <div key={step.id} className="relative flex flex-col items-center bg-slate-50 px-2 dark:bg-[#1a658d]">
                    <div 
                      className={clsx(
                        "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all duration-300",
                        step.id < currentStep 
                          ? "border-[#1a658d] bg-[#1a658d] text-white"
                          : step.id === currentStep 
                          ? "border-[#1a658d] bg-white text-[#1a658d] shadow-[0_0_0_4px_rgba(26,101,141,0.2)] dark:bg-slate-800"
                          : "border-slate-300 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-800"
                      )}
                    >
                      {step.id < currentStep ? <Check className="h-4 w-4" /> : step.id}
                    </div>
                    <span className={clsx(
                      "mt-2 text-xs font-semibold transition-colors",
                      step.id <= currentStep ? "text-[#1a658d]" : "text-slate-400"
                    )}>
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Wizard Content */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-8">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  {t(`${Object.keys(t.raw('steps'))[currentStep - 1]}.title`) || t("title")}
                </h2>
                <p className="text-slate-500 dark:text-slate-400">
                  {t(`${Object.keys(t.raw('steps'))[currentStep - 1]}.subtitle`) || t("subtitle")}
                </p>
              </div>

              <div className="min-h-[400px]">
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={currentStep}
                    custom={direction}
                    variants={variants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  >
                    {currentStep === 1 && (
                      <StepLocation 
                        data={formData} 
                        updateData={updateFormData} 
                        errors={errors} 
                      />
                    )}
                    {currentStep === 2 && (
                      <StepTests 
                        data={formData} 
                        updateData={updateFormData}
                        categories={initialCategories}
                        tests={initialTests}
                      />
                    )}
                    {currentStep === 3 && (
                      <StepSchedule 
                        data={formData} 
                        updateData={updateFormData} 
                      />
                    )}
                    {currentStep === 4 && (
                      <StepConfirm data={formData} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Navigation Buttons */}
              {submitError && (
                <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-400">
                  {submitError}
                </div>
              )}
              <div className="mt-8 flex justify-between border-t border-slate-100 pt-6 dark:border-slate-700">
                <button
                  onClick={handleBack}
                  disabled={currentStep === 1}
                  className={clsx(
                    "flex items-center gap-2 rounded-lg px-6 py-2.5 font-medium transition-all",
                    currentStep === 1
                      ? "cursor-not-allowed text-slate-300 dark:text-slate-600"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                  )}
                >
                  <ChevronLeft className={clsx("h-4 w-4", isRTL && "rotate-180")} />
                  {t("actions.back")}
                </button>

                {currentStep === 4 ? (
                  <button
                    onClick={handleConfirm}
                    disabled={isSubmitting}
                    className="flex items-center gap-2 rounded-xl bg-[#1a658d] px-8 py-3 font-semibold text-white shadow-lg transition-all hover:bg-[#145a7a] hover:shadow-xl disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        {t("confirmation.processing")}
                      </>
                    ) : (
                      t("confirmation.confirmButton")
                    )}
                  </button>
                ) : (
                  <button
                    onClick={handleNext}
                    className="flex items-center gap-2 rounded-xl bg-[#1a658d] px-8 py-3 font-semibold text-white shadow-lg transition-all hover:bg-[#145a7a] hover:shadow-xl"
                  >
                    {t("actions.next")}
                    <ChevronRight className={clsx("h-4 w-4", isRTL && "rotate-180")} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Summary */}
          <div className="hidden lg:col-span-4 lg:block">
            <BookingSummary data={formData} currentStep={currentStep} />
          </div>
        </div>
      </main>
      
      <NewLabFooter />
    </div>
  );
}
