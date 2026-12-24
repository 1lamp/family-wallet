export const faNumber = (value: number) => new Intl.NumberFormat('fa-IR').format(value);
export const toman = (value: number) => faNumber(Math.round(value));
export const jalaliDate = (value: string | Date | null | undefined) => {
  if (value == null || value === "") return "—";
  if (value instanceof Date && Number.isNaN(value.getTime())) return "—";
  const raw = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  const datePart = raw.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];
  const date = new Date(datePart ? `${datePart}T12:00:00Z` : raw);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
};
export function normalizeDigits(value: string) {
  return value.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}
