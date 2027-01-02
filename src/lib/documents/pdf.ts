import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Cairo_400Regular, Cairo_700Bold } from "@expo-google-fonts/cairo";
import { restampPdf } from "@/lib/documents/pdfStamp";

const safeName = (s: string) => s.replace(/[\\/:*?"<>|\s]+/g, "-").slice(0, 60) || "document";

let fontCss: string | null = null;

/**
 * يضمّن خط Cairo (خط التطبيق) داخل HTML كـ base64 حتى لا يعتمد الملف على خطوط عربية قد لا توجد في الجهاز.
 * عند أي فشل نعيد نصًا فارغًا فتُستعمل خطوط النظام (القوالب تحوي قائمة بدائل).
 */
async function arabicFontCss(): Promise<string> {
  if (fontCss !== null) return fontCss;
  try {
    const face = async (mod: number, weight: number) => {
      const a = Asset.fromModule(mod);
      await a.downloadAsync();
      const b64 = await FileSystem.readAsStringAsync(a.localUri ?? a.uri, { encoding: FileSystem.EncodingType.Base64 });
      return `@font-face{font-family:"DPCairo";font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format("truetype");}`;
    };
    fontCss = (await face(Cairo_400Regular as unknown as number, 400)) + (await face(Cairo_700Bold as unknown as number, 700));
  } catch {
    fontCss = "";
  }
  return fontCss;
}

/**
 * يحوّل HTML إلى PDF بمقاس A4 ويفتح قائمة المشاركة (واتساب، حفظ، طباعة...).
 * بعد التوليد: يوحّد الهوامش ويرقّم الصفحات (pdfStamp)، وعند فشل ذلك يُسلَّم الملف الأصلي.
 * يعيد رسالة خطأ نصية عند الفشل، أو null عند النجاح.
 * يحتاج حزمة expo-print (وحدة أصلية: تتطلب إعادة بناء التطبيق بعد تثبيتها).
 */
export async function sharePdf(html: string, name: string): Promise<string | null> {
  let Print: any;
  try {
    Print = require("expo-print");
  } catch {
    return "ميزة PDF تحتاج تثبيت حزمة expo-print ثم إعادة بناء التطبيق.";
  }
  try {
    const css = await arabicFontCss();
    const withFont = css ? (html.includes("</head>") ? html.replace("</head>", `<style>${css}</style></head>`) : `<style>${css}</style>${html}`) : html;
    // 595×842 = A4 بالنقاط (مقاس الصفحة الافتراضي كان US Letter)
    const { uri } = await Print.printToFileAsync({ html: withFont, width: 595, height: 842 });
    if (!uri) return null; // المتصفح: فُتحت نافذة الطباعة
    const dest = `${FileSystem.cacheDirectory}${safeName(name)}.pdf`;
    let out: string = uri;
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      const stamped = await restampPdf(b64);
      await FileSystem.writeAsStringAsync(dest, stamped, { encoding: FileSystem.EncodingType.Base64 });
      out = dest;
    } catch {
      // فشل التوحيد/الترقيم: نسلّم الملف الأصلي باسم مفهوم
      try {
        await FileSystem.deleteAsync(dest, { idempotent: true });
        await FileSystem.moveAsync({ from: uri, to: dest });
        out = dest;
      } catch {
        // الاسم الأصلي يكفي
      }
    }
    if (!(await Sharing.isAvailableAsync())) return "المشاركة غير متاحة على هذا الجهاز.";
    await Sharing.shareAsync(out, { mimeType: "application/pdf", dialogTitle: name, UTI: "com.adobe.pdf" });
    return null;
  } catch (e: any) {
    return `تعذّر إنشاء الملف: ${e?.message ?? "خطأ غير معروف"}`;
  }
}
