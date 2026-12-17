import { describe, expect, it } from "vitest";
import {
  MAX_TERM_IN_MONTHS,
  annualReturnFrom,
  clampTermInMonths,
  getDefaultFormData,
  monthsToYears,
  monthlyReturnFrom,
  parseFormDataFromSearch,
  serializeFormData,
  yearsToMonths,
} from "./urlState";

describe("parseFormDataFromSearch", () => {
  it("returns defaults for an empty search", () => {
    expect(parseFormDataFromSearch("")).toEqual(getDefaultFormData());
  });

  it("hydrates numeric fields from the query string", () => {
    const form = parseFormDataFromSearch(
      "?initialValue=50000&monthlyContribution=2200&termInMonths=60&annualContributionMonth=11",
    );
    expect(form.initialValue).toBe(50000);
    expect(form.monthlyContribution).toBe(2200);
    expect(form.termInMonths).toBe(60);
    expect(form.annualContributionMonth).toBe(11);
  });

  it("accepts a search string without the leading question mark", () => {
    expect(parseFormDataFromSearch("termInMonths=36").termInMonths).toBe(36);
  });

  it("derives the annual return from the monthly return", () => {
    const form = parseFormDataFromSearch("?monthlyReturn=0.007");
    expect(form.returnInputMode).toBe("monthly");
    expect(form.annualReturn).toBeCloseTo(annualReturnFrom(0.007), 12);
  });

  it("derives the monthly return from the annual return", () => {
    const form = parseFormDataFromSearch("?annualReturn=0.12");
    expect(form.returnInputMode).toBe("annual");
    expect(form.monthlyReturn).toBeCloseTo(monthlyReturnFrom(0.12), 12);
  });

  it("prefers the monthly return when both returns are present", () => {
    const form = parseFormDataFromSearch(
      "?monthlyReturn=0.01&annualReturn=0.5",
    );
    expect(form.returnInputMode).toBe("monthly");
    expect(form.monthlyReturn).toBe(0.01);
  });

  it("falls back to defaults for invalid values", () => {
    const defaults = getDefaultFormData();
    const form = parseFormDataFromSearch(
      "?initialValue=abc&monthlyReturn=Infinity&termInMonths=-3&annualContributionMonth=99",
    );
    expect(form.initialValue).toBe(defaults.initialValue);
    expect(form.monthlyReturn).toBe(defaults.monthlyReturn);
    expect(form.termInMonths).toBe(defaults.termInMonths);
    expect(form.annualContributionMonth).toBe(defaults.annualContributionMonth);
  });

  it("rejects a term above the maximum", () => {
    const defaults = getDefaultFormData();
    const form = parseFormDataFromSearch(
      `?termInMonths=${MAX_TERM_IN_MONTHS + 1}`,
    );
    expect(form.termInMonths).toBe(defaults.termInMonths);
  });

  it("accepts the maximum term", () => {
    const form = parseFormDataFromSearch(`?termInMonths=${MAX_TERM_IN_MONTHS}`);
    expect(form.termInMonths).toBe(MAX_TERM_IN_MONTHS);
  });

  it("hydrates the start date from the query string", () => {
    const form = parseFormDataFromSearch("?startDate=2026-01-15");
    expect(form.startDate.year).toBe(2026);
    expect(form.startDate.month).toBe(1);
    expect(form.startDate.day).toBe(15);
  });

  it("falls back to the default start date for an impossible calendar date", () => {
    const defaults = getDefaultFormData();
    const form = parseFormDataFromSearch("?startDate=2026-02-31");
    expect(form.startDate.equals(defaults.startDate)).toBe(true);
  });

  it("falls back to the default start date for a malformed date", () => {
    const defaults = getDefaultFormData();
    const form = parseFormDataFromSearch("?startDate=15-01-2026");
    expect(form.startDate.equals(defaults.startDate)).toBe(true);
  });

  it("keeps the same start date across parses on the same day", () => {
    const first = parseFormDataFromSearch("");
    const second = parseFormDataFromSearch("");
    expect(first.startDate.equals(second.startDate)).toBe(true);
  });

  it("reads the legacy adjustment param name", () => {
    const form = parseFormDataFromSearch(
      "?annualMonthlyContributionAdjustment=0.25",
    );
    expect(form.monthlyContributionAdjustment).toBe(0.25);
  });

  it("prefers the current adjustment param over the legacy one", () => {
    const form = parseFormDataFromSearch(
      "?monthlyContributionAdjustment=0.05&annualMonthlyContributionAdjustment=0.25",
    );
    expect(form.monthlyContributionAdjustment).toBe(0.05);
  });

  it("hydrates the adjustment month", () => {
    expect(
      parseFormDataFromSearch("?monthlyContributionAdjustmentMonth=7")
        .monthlyContributionAdjustmentMonth,
    ).toBe(7);
  });
});

describe("serializeFormData", () => {
  it("omits values equal to the defaults", () => {
    expect(serializeFormData(getDefaultFormData())).toBe("");
  });

  it("round-trips non default values", () => {
    const search =
      "initialValue=50000&monthlyContribution=2200&termInMonths=60&annualContributionMonth=11";
    const parsed = parseFormDataFromSearch(`?${search}`);
    const serialized = serializeFormData(parsed);
    expect(parseFormDataFromSearch(`?${serialized}`)).toEqual(parsed);
  });

  it("round-trips a custom start date", () => {
    const parsed = parseFormDataFromSearch("?startDate=2026-03-09");
    expect(serializeFormData(parsed)).toBe("startDate=2026-03-09");
  });

  it("persists only the edited return field", () => {
    const monthly = parseFormDataFromSearch("?monthlyReturn=0.007");
    expect(serializeFormData(monthly)).toBe("monthlyReturn=0.007");

    const annual = parseFormDataFromSearch("?annualReturn=0.12");
    expect(serializeFormData(annual)).toBe("annualReturn=0.12");
  });

  it("omits the annual return when it equals the default", () => {
    expect(
      serializeFormData({ ...getDefaultFormData(), returnInputMode: "annual" }),
    ).toBe("");
  });
});

describe("clampTermInMonths", () => {
  it("rounds fractional months", () => {
    expect(clampTermInMonths(18.6)).toBe(19);
  });

  it("clamps to zero on the lower bound", () => {
    expect(clampTermInMonths(-5)).toBe(0);
  });

  it("clamps to the maximum on the upper bound", () => {
    expect(clampTermInMonths(MAX_TERM_IN_MONTHS + 500)).toBe(
      MAX_TERM_IN_MONTHS,
    );
  });

  it("returns zero for non finite input", () => {
    expect(clampTermInMonths(Number.NaN)).toBe(0);
    expect(clampTermInMonths(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("month and year conversion", () => {
  it("converts months to years with two decimals", () => {
    expect(monthsToYears(120)).toBe(10);
    expect(monthsToYears(18)).toBe(1.5);
  });

  it("converts years to whole months", () => {
    expect(yearsToMonths(10)).toBe(120);
    expect(yearsToMonths(1.5)).toBe(18);
  });

  it("round-trips whole years", () => {
    expect(monthsToYears(yearsToMonths(7))).toBe(7);
  });
});
