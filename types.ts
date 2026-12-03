/** لقطة عرض تُمرَّر لدوال الرسم. */
export interface View {
  W: number;            // عرض المنطقة المنطقية (بكسل CSS)
  H: number;
  s: number;            // معامل التكبير (بكسل لكل وحدة عالم)
  viewH: number;        // ارتفاع الرؤية بوحدات العالم
  cam: { x: number; y: number };
  time: number;
}
