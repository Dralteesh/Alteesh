import type { ReactNode } from "react";

/** محتوى قسم: عقدة جاهزة، أو دالة تُبنى عند الفتح فقط (تحميل كسول: لا حساب ولا عقد React لقسم مطويّ) */
export type LazyChildren = ReactNode | (() => ReactNode);

/**
 * يحسم محتوى قسم قابل للطيّ. مطويّ: null دون استدعاء الدالة. مفتوح: الدالة تُستدعى (أو العقدة كما هي).
 * عقدة جاهزة تُمرَّر كما كانت، فكل استعمال قديم يعمل بلا تغيير.
 */
export function resolveLazy(children: LazyChildren, open: boolean): ReactNode {
  if (!open) return null;
  return typeof children === "function" ? (children as () => ReactNode)() : children;
}
