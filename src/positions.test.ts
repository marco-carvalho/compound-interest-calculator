import { describe, expect, it } from "vitest";
import { buildPositions } from "./positions";
import { getDefaultFormData, type FormData } from "./urlState";

function makeForm(overrides: Partial<FormData>): FormData {
  return { ...getDefaultFormData(), ...overrides };
}

function monthIndexOf(date: Temporal.PlainDate): number {
  return date.month - 1;
}

function monthsOf(positions: { date: Temporal.PlainDate }[]): number[] {
  return positions.map((position) => monthIndexOf(position.date));
}

describe("buildPositions", () => {
  it("starts with the initial value and no contributions applied", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 15 }),
        termInMonths: 0,
      }),
    );
    expect(positions).toHaveLength(1);
    expect(positions[0].partialBalance).toBe(1000000);
    expect(positions[0].annualContribution).toBe(0);
  });

  it("returns one position per month plus the starting point", () => {
    expect(buildPositions(makeForm({ termInMonths: 24 }))).toHaveLength(25);
  });

  it("keeps the start date as the first row date", () => {
    const startDate = Temporal.PlainDate.from({
      year: 2026,
      month: 5,
      day: 10,
    });
    const positions = buildPositions(makeForm({ startDate, termInMonths: 3 }));
    expect(positions[0].date.equals(startDate)).toBe(true);
  });

  it("returns to the original day after a short month", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from("2026-01-31"),
        termInMonths: 3,
      }),
    );
    expect(positions.map((position) => position.date.toString())).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });

  it("clamps to the last day of February in a leap year", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from("2028-01-31"),
        termInMonths: 2,
      }),
    );
    expect(positions.map((position) => position.date.toString())).toEqual([
      "2028-01-31",
      "2028-02-29",
      "2028-03-31",
    ]);
  });
});

describe("monthly contribution adjustment", () => {
  it("applies the adjustment only in the configured month", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
        termInMonths: 24,
        monthlyContribution: 1000,
        monthlyContributionAdjustment: 0.1,
        monthlyContributionAdjustmentMonth: 5,
        monthlyReturn: 0,
        initialValue: 0,
        annualContribution: 0,
      }),
    );
    const mayPositions = positions.filter(
      (position) => monthIndexOf(position.date) === 5,
    );
    const junePositions = positions.filter(
      (position) => monthIndexOf(position.date) === 6,
    );
    expect(mayPositions[0].monthlyContribution).toBeCloseTo(1100, 6);
    expect(junePositions[0].monthlyContribution).toBeCloseTo(1100, 6);
  });

  it("does not adjust in the last month of the year unless configured there", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
        termInMonths: 12,
        monthlyContribution: 1000,
        monthlyContributionAdjustment: 0.1,
        monthlyContributionAdjustmentMonth: 5,
        monthlyReturn: 0,
        initialValue: 0,
        annualContribution: 0,
      }),
    );
    const december = positions.find(
      (position) =>
        monthIndexOf(position.date) === 11 && position.date.year === 2026,
    );
    expect(december?.monthlyContribution).toBeCloseTo(1100, 6);
  });

  it("only adjusts once per year", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
        termInMonths: 36,
        monthlyContribution: 1000,
        monthlyContributionAdjustment: 0.1,
        monthlyContributionAdjustmentMonth: 3,
        monthlyReturn: 0,
        initialValue: 0,
        annualContribution: 0,
      }),
    );
    const aprilPositions = positions.filter(
      (position) => monthIndexOf(position.date) === 3,
    );
    expect(aprilPositions).toHaveLength(3);
    expect(aprilPositions[0].monthlyContribution).toBeCloseTo(1100, 6);
    expect(aprilPositions[1].monthlyContribution).toBeCloseTo(1210, 6);
    expect(aprilPositions[2].monthlyContribution).toBeCloseTo(1331, 6);
  });

  it("keeps the contribution flat for a zero adjustment", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
        termInMonths: 24,
        monthlyContribution: 1000,
        monthlyContributionAdjustment: 0,
        monthlyReturn: 0,
        initialValue: 0,
        annualContribution: 0,
      }),
    );
    const contributions = positions
      .slice(1)
      .map((position) => position.monthlyContribution);
    expect(new Set(contributions)).toEqual(new Set([1000]));
  });

  it("adjusts in December of each year when configured for December", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
        termInMonths: 23,
        monthlyContribution: 1000,
        monthlyContributionAdjustment: 0.1,
        monthlyContributionAdjustmentMonth: 11,
        monthlyReturn: 0,
        initialValue: 0,
        annualContribution: 0,
      }),
    );
    const decemberPositions = positions.filter(
      (position) => monthIndexOf(position.date) === 11,
    );
    expect(
      decemberPositions.map((position) =>
        Number(position.monthlyContribution.toFixed(6)),
      ),
    ).toEqual([1100, 1210]);
  });

  it("covers every month index without overlapping", () => {
    for (let month = 0; month < 12; month++) {
      const positions = buildPositions(
        makeForm({
          startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
          termInMonths: 12,
          monthlyContributionAdjustmentMonth: month,
          monthlyContributionAdjustment: 0.5,
          monthlyReturn: 0,
          initialValue: 0,
          annualContribution: 0,
        }),
      );
      const months = monthsOf(positions.slice(1));
      expect(months).toContain(month);
    }
  });
});

describe("annual contribution month", () => {
  it("places the annual contribution only in the configured month", () => {
    const positions = buildPositions(
      makeForm({
        startDate: Temporal.PlainDate.from({ year: 2026, month: 1, day: 1 }),
        termInMonths: 24,
        annualContribution: 12000,
        annualContributionMonth: 8,
      }),
    );
    const contributed = positions.filter(
      (position) => position.annualContribution > 0,
    );
    expect(contributed).toHaveLength(2);
    expect(
      contributed.every((position) => monthIndexOf(position.date) === 8),
    ).toBe(true);
  });

  it("ignores the configured month when the amount is zero", () => {
    const positions = buildPositions(
      makeForm({
        annualContribution: 0,
        annualContributionMonth: 8,
        termInMonths: 24,
      }),
    );
    expect(
      positions.every((position) => position.annualContribution === 0),
    ).toBe(true);
  });
});
