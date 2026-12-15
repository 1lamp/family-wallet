export type BankInfo = { id: string; name: string; cardBins: string[]; ibanCode: string };

// Bundled local reference data; no runtime API or CDN dependency.
// BIN and Sheba-code references cross-checked with https://github.com/mehrnet/IranianBanks (MIT).
export const iranianBanks: BankInfo[] = [
  { id: "melli", name: "بانک ملی ایران", cardBins: ["603799", "170019"], ibanCode: "017" },
  { id: "sepah", name: "بانک سپه", cardBins: ["589210", "627381", "639599", "627760"], ibanCode: "015" },
  { id: "mellat", name: "بانک ملت", cardBins: ["610433", "991975"], ibanCode: "012" },
  { id: "saderat", name: "بانک صادرات ایران", cardBins: ["603769", "903769"], ibanCode: "019" },
  { id: "tejarat", name: "بانک تجارت", cardBins: ["585983", "627353"], ibanCode: "018" },
  { id: "keshavarzi", name: "بانک کشاورزی", cardBins: ["603770", "639217"], ibanCode: "016" },
  { id: "maskan", name: "بانک مسکن", cardBins: ["628023"], ibanCode: "014" },
  { id: "refah", name: "بانک رفاه کارگران", cardBins: ["589463"], ibanCode: "013" },
  { id: "pasargad", name: "بانک پاسارگاد", cardBins: ["639347"], ibanCode: "057" },
  { id: "wepod", name: "ویپاد (ترابانک پاسارگاد)", cardBins: ["502229"], ibanCode: "057" },
  { id: "saman", name: "بانک سامان", cardBins: ["621986"], ibanCode: "056" },
  { id: "blu", name: "بلوبانک", cardBins: ["62198618", "62198619"], ibanCode: "056" },
  { id: "parsian", name: "بانک پارسیان", cardBins: ["622106", "639194", "627884"], ibanCode: "054" },
  { id: "eghtesad-novin", name: "بانک اقتصاد نوین", cardBins: ["627412"], ibanCode: "055" },
  { id: "karafarin", name: "بانک کارآفرین", cardBins: ["627488", "502910"], ibanCode: "053" },
  { id: "sina", name: "بانک سینا", cardBins: ["639346"], ibanCode: "059" },
  { id: "sarmayeh", name: "بانک سرمایه", cardBins: ["639607"], ibanCode: "058" },
  { id: "shahr", name: "بانک شهر", cardBins: ["502806", "504706"], ibanCode: "061" },
  { id: "day", name: "بانک دی", cardBins: ["502938"], ibanCode: "066" },
  { id: "gardeshgari", name: "بانک گردشگری", cardBins: ["505416", "505426"], ibanCode: "064" },
  { id: "mehr", name: "بانک قرض‌الحسنه مهر ایران", cardBins: ["606373"], ibanCode: "060" },
  { id: "post", name: "پست بانک ایران", cardBins: [], ibanCode: "021" },
  { id: "tosee-taavon", name: "بانک توسعه تعاون", cardBins: ["502908"], ibanCode: "051" },
  { id: "export", name: "بانک توسعه صادرات ایران", cardBins: ["627648", "207177"], ibanCode: "020" },
  { id: "sanat", name: "بانک صنعت و معدن", cardBins: ["627961"], ibanCode: "022" },
  { id: "melal", name: "موسسه اعتباری ملل", cardBins: ["606256"], ibanCode: "075" },
  { id: "noor", name: "موسسه اعتباری نور", cardBins: ["507677"], ibanCode: "080" },
  { id: "middle-east", name: "بانک خاورمیانه", cardBins: ["585947"], ibanCode: "078" },
  { id: "resalat", name: "بانک قرض‌الحسنه رسالت", cardBins: [], ibanCode: "070" },
  { id: "iran-zamin", name: "بانک ایران زمین", cardBins: [], ibanCode: "069" },
];

export function normalizeDigits(value: string) {
  return value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}
export function normalizeFinancialNumber(value: string) { return normalizeDigits(value).replace(/[\s-]/g, "").toUpperCase(); }
export function isValidIranianCard(value: string) {
  const card = normalizeFinancialNumber(value);
  if (!/^\d{16}$/.test(card)) return false;
  let sum = 0;
  for (let i = 0; i < card.length; i++) { let digit = Number(card[i]); if (i % 2 === 0) { digit *= 2; if (digit > 9) digit -= 9; } sum += digit; }
  return sum % 10 === 0;
}
export function isValidIranianSheba(value: string) {
  const sheba = normalizeFinancialNumber(value);
  if (!/^IR\d{24}$/.test(sheba)) return false;
  const rearranged = sheba.slice(4) + "1827" + sheba.slice(2, 4);
  let remainder = 0;
  for (const digit of rearranged) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}
export function detectIranianBank(cardValue: string, shebaValue: string) {
  const card = normalizeFinancialNumber(cardValue); const sheba = normalizeFinancialNumber(shebaValue);
  if (card.length >= 6) {
    const bank = iranianBanks.flatMap((item) => item.cardBins.map((bin) => ({ item, bin }))).filter(({ bin }) => card.startsWith(bin)).sort((a, b) => b.bin.length - a.bin.length)[0]?.item;
    if (bank) return { bankName: bank.name, source: "card" as const, valid: card.length === 16 ? isValidIranianCard(card) : null };
  }
  if (/^IR\d{24}$/.test(sheba)) { const bank = iranianBanks.find((item) => item.ibanCode === sheba.slice(4, 7)); if (bank) return { bankName: bank.name, source: "sheba" as const, valid: isValidIranianSheba(sheba) }; }
  return { bankName: null, source: null, valid: null };
}
