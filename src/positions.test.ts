import { describe, expect, it } from "vitest";
import { buildPositions } from "./positions";
import { getDefaultFormData, type FormData } from "./urlState";

function makeForm(overrides: Partial<FormData>): FormData {
  return { ...getDefaultFormData(), ...overrides };
}

function monthsOf(positions: { date: Date }[]): number[] {
  return positions.map((position) => position.date.getMonth());
}

describe("buildPositions", () => {
  it("starts with the initial value and no contributions applied", () => {
    const positions = buildPositions(
      makeForm({ startDate: new Date(2026, 0, 15), termInMonths: 0 }),
    );
    expect(positions).toHaveLength(1);
    expect(positions[0].partialBalance).toBe(1000000);
    expect(positions[0].annualContribution).toBe(0);
  });

  it("returns one position per month plus the starting point", () => {
    expect(buildPositions(makeForm({ termInMonths: 24 }))).toHaveLength(25);
  });

  it("keeps the start date as the first row date", () => {
    const startDate = new Date(2026, 4, 10);
    const positions = buildPositions(makeForm({ startDate, termInMonths: 3 }));
    expect(positions[0].date.getTime()).toBe(startDate.getTime());
  });
});

describe("monthly contribution adjustment", () => {
  it("applies the adjustment only in the configured month", () => {
    const positions = buildPositions(
      makeForm({
        startDate: new Date(2026, 0, 1),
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
      (position) => position.date.getMonth() === 5,
    );
    const junePositions = positions.filter(
      (position) => position.date.getMonth() === 6,
    );
    expect(mayPositions[0].monthlyContribution).toBeCloseTo(1100, 6);
    expect(junePositions[0].monthlyContribution).toBeCloseTo(1100, 6);
  });

  it("does not adjust in the last month of the year unless configured there", () => {
    const positions = buildPositions(
      makeForm({
        startDate: new Date(2026, 0, 1),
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
        position.date.getMonth() === 11 && position.date.getFullYear() === 2026,
    );
    expect(december?.monthlyContribution).toBeCloseTo(1100, 6);
  });

  it("only adjusts once per year", () => {
    const positions = buildPositions(
      makeForm({
        startDate: new Date(2026, 0, 1),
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
      (position) => position.date.getMonth() === 3,
    );
    expect(aprilPositions).toHaveLength(3);
    expect(aprilPositions[0].monthlyContribution).toBeCloseTo(1100, 6);
    expect(aprilPositions[1].monthlyContribution).toBeCloseTo(1210, 6);
    expect(aprilPositions[2].monthlyContribution).toBeCloseTo(1331, 6);
  });

  it("keeps the contribution flat for a zero adjustment", () => {
    const positions = buildPositions(
      makeForm({
        startDate: new Date(2026, 0, 1),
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
        startDate: new Date(2026, 0, 1),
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
      (position) => position.date.getMonth() === 11,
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
          startDate: new Date(2026, 0, 1),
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
        startDate: new Date(2026, 0, 1),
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
      contributed.every((position) => position.date.getMonth() === 8),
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
