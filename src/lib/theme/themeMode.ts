/** حالة الوضع الليلي على مستوى الوحدة (بلا اعتماديات): تقرؤها ألوان Clr أثناء الرسم */
let dark = false;
export const isDark = () => dark;
export const setDark = (v: boolean) => {
  dark = v;
};

/** ثيم الألوان الفاتح الحالي (5.8): حالة على مستوى الوحدة كالوضع الليلي، يضبطها ThemeRoot قبل رسم الأبناء */
let themeId: string = "default";
export const getThemeId = () => themeId;
export const setThemeId = (v: string) => {
  themeId = v;
};

/** ألوان بطاقات العيادة المخصّصة، يضبطها ThemeRoot قبل رسم الأبناء */
let cards: { brand?: string; light?: string; beige?: string; blue?: string } = {};
export const getCardColors = () => cards;
export const setCardColors = (v: typeof cards) => {
  cards = v;
};
