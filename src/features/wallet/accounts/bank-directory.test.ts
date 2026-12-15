import { describe, expect, it } from "vitest";
import { detectIranianBank, isValidIranianCard, isValidIranianSheba, normalizeFinancialNumber } from "./bank-directory";

describe("Iranian bank directory", () => {
  it("normalizes Persian digits and separators", () => { expect(normalizeFinancialNumber("۶۲۱۹-۸۶۱۸ ۱۲۳۴۵۶۷۸")).toBe("6219861812345678"); });
  it("prefers Blu Bank's longer BIN over Saman", () => {
    expect(detectIranianBank("6219861812345678", "").bankName).toBe("بلوبانک");
    expect(detectIranianBank("6219860012345678", "").bankName).toBe("بانک سامان");
  });
  it("detects bank from Sheba bank code", () => { expect(detectIranianBank("", "IR240170000000000000000000").bankName).toBe("بانک ملی ایران"); });
  it("validates card and Sheba checksums", () => {
    expect(isValidIranianCard("6037990000000006")).toBe(true);
    expect(isValidIranianSheba("IR240170000000000000000000")).toBe(true);
  });
});
