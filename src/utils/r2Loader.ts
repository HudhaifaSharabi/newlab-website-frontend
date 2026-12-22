// utils/r2Loader.ts
const PRIVATE_R2_HOST =
  "3cb73da2669637aaf8ec61edce1d29aa.r2.cloudflarestorage.com/newlab-storage";
const PUBLIC_R2_HOST = "pub-0934a1d749124b68b6fc5e4428ccc952.r2.dev";
const FRAPPE_API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://admin.newlabspecialized.com"
).replace(/\/$/, "");

function encodePath(path: string): string {
  return path
    .replace(/^\/+/, "")
    .split("/")
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join("/");
}

export default function r2Loader({
  src,
  width,
  quality,
}: {
  src: string;
  width?: number;
  quality?: number;
}) {
  if (!src) return "";
  const trimmed = src.trim();

  // 1. روابط frappe_s3_attachment.controller.generate_file?key=...
  //    نستخرج منها الـ key ونوجهها مباشرة إلى رابط R2 العام لأن endpoint الخاص بـ Frappe يعيد 403 للزوار
  if (trimmed.includes("frappe_s3_attachment.controller.generate_file")) {
    try {
      const parsed = new URL(
        trimmed.startsWith("http") ? trimmed : `${FRAPPE_API_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`
      );
      const key = parsed.searchParams.get("key");
      if (key) {
        return `https://${PUBLIC_R2_HOST}/${encodePath(key)}?w=${width || 800}&q=${quality || 75}`;
      }
    } catch {
      // Fallback below
    }
  }

  // 2. رابط R2 الخاص (المغلق) -> تحويله إلى رابط R2 العام مع ترميز المسافات
  if (trimmed.includes(PRIVATE_R2_HOST)) {
    const cleanSrc = trimmed.replace(/^https?:\/\/[^/]+\/newlab-storage\//, "");
    return `https://${PUBLIC_R2_HOST}/${encodePath(cleanSrc)}?w=${width || 800}&q=${quality || 75}`;
  }

  // 3. روابط ملفات مخزنة محلياً على سيرفر Frappe (/files/... أو /private/files/... أو /api/method/...)
  if (
    trimmed.startsWith("/files/") ||
    trimmed.startsWith("/private/files/") ||
    trimmed.startsWith("/api/method/")
  ) {
    const encoded = trimmed.includes(" ") ? trimmed.replace(/ /g, "%20") : trimmed;
    return `${FRAPPE_API_URL}${encoded}`;
  }

  // 4. أي رابط خارجي (CDN عام، Frappe كامل، Unsplash، YouTube) أو ملف محلي من public/
  return trimmed.includes(" ") ? trimmed.replace(/ /g, "%20") : trimmed;
}