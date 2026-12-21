// React 19 لم يعد يعرّف النطاق العام JSX؛ مجلد vendor/calendar-kit (ممنوع تعديله) ما زال يستعمله.
import type { JSX as ReactJSX } from "react";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    type Element = ReactJSX.Element;
  }
}
