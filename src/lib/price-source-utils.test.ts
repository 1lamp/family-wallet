import { describe, expect, it } from "vitest";
import { parsePositivePrice, readJsonPath, validatePriceSourceUrl } from "./price-source-utils";

describe("price source validation", () => {
  it("accepts only HTTPS URLs on explicitly allowed hosts", () => {
    expect(validatePriceSourceUrl("https://prices.example.com/api", ["prices.example.com"]).hostname).toBe("prices.example.com");
    expect(() => validatePriceSourceUrl("http://prices.example.com/api", ["prices.example.com"])).toThrow();
    expect(() => validatePriceSourceUrl("https://other.example.com/api", ["prices.example.com"])).toThrow();
    expect(() => validatePriceSourceUrl("https://user:pass@prices.example.com/api", ["prices.example.com"])).toThrow();
  });
  it("reads a nested JSON field", () => {
    expect(readJsonPath({ data: { quote: { last: "12345.67" } } }, "data.quote.last")).toBe("12345.67");
    expect(() => readJsonPath({ data: {} }, "data.price")).toThrow();
    expect(() => readJsonPath({}, "__proto__.constructor")).toThrow();
  });
  it("accepts only finite positive decimal prices within the safe integer range", () => {
    expect(parsePositivePrice("12345.67")).toBe(12345.67);
    expect(() => parsePositivePrice("0")).toThrow();
    expect(() => parsePositivePrice("-5")).toThrow();
    expect(() => parsePositivePrice("12,345")).toThrow();
    expect(() => parsePositivePrice("NaN")).toThrow();
    expect(() => parsePositivePrice("9007199254740992")).toThrow();
  });
});
