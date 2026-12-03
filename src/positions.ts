import { z } from "zod";
import type { FormData } from "./urlState";

export const positionSchema = z.object({
  date: z.date(),
  partialBalance: z.number(),
  monthlyContribution: z.number(),
  annualContribution: z.number(),
});

export type Position = z.infer<typeof positionSchema>;

const monthlyContributionArgsSchema = z.object({
  previous: z.number(),
  month: z.number().int().min(0).max(11),
  adjustmentMonth: z.number().int().min(0).max(11),
  adjustment: z.number(),
});

type MonthlyContributionArgs = z.infer<typeof monthlyContributionArgsSchema>;

function resolveMonthlyContribution({
  previous,
  month,
  adjustmentMonth,
  adjustment,
}: MonthlyContributionArgs): number {
  if (month !== adjustmentMonth) {
    return previous;
  }
  return previous * (1 + adjustment);
}

const annualContributionArgsSchema = z.object({
  amount: z.number(),
  month: z.number().int().min(0).max(11),
  contributionMonth: z.number().int().min(0).max(11),
});

type AnnualContributionArgs = z.infer<typeof annualContributionArgsSchema>;

function resolveAnnualContribution({
  amount,
  month,
  contributionMonth,
}: AnnualContributionArgs): number {
  if (amount <= 0 || month !== contributionMonth) {
    return 0;
  }
  return amount;
}

const addMonths = (date: Date, months: number): Date => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
};

export function buildPositions(formData: FormData): Position[] {
  const {
    startDate,
    initialValue,
    monthlyContribution,
    monthlyContributionAdjustment,
    monthlyContributionAdjustmentMonth,
    annualContribution,
    annualContributionMonth,
    monthlyReturn,
    termInMonths,
  } = formData;
  const positions: Position[] = [
    {
      date: startDate,
      partialBalance: initialValue,
      monthlyContribution,
      annualContribution: 0,
    },
  ];
  for (let index = 0; index < termInMonths; index++) {
    const previous = positions[index];
    const date = addMonths(previous.date, 1);
    const partialBalance =
      (previous.partialBalance +
        previous.monthlyContribution +
        previous.annualContribution) *
      (1 + monthlyReturn);
    positions.push({
      date,
      partialBalance,
      monthlyContribution: resolveMonthlyContribution({
        previous: previous.monthlyContribution,
        month: date.getMonth(),
        adjustmentMonth: monthlyContributionAdjustmentMonth,
        adjustment: monthlyContributionAdjustment,
      }),
      annualContribution: resolveAnnualContribution({
        amount: annualContribution,
        month: date.getMonth(),
        contributionMonth: annualContributionMonth,
      }),
    });
  }
  return positions;
}
