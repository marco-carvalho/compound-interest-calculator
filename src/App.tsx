import { useMemo, useState, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import InputComponent from "./components/InputComponent";
import SelectComponent from "./components/SelectComponent";
import type { FormData } from "./urlState";
import {
  annualReturnFrom,
  monthlyReturnFrom,
  useFormUrlState,
} from "./urlState";

const addMonths = (date: Date, months: number): Date => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
};

const formatMonthYear = (date: Date): string => {
  const month = date.toLocaleDateString(navigator.language, { month: "short" });
  const year = String(date.getFullYear()).slice(-2);
  return `${month}/${year}`;
};

const monthNames = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleDateString(navigator.language, {
    month: "long",
  }),
);

const iconButtonClassName =
  "flex items-center justify-center p-2 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900";

interface Position {
  date: Date;
  partialBalance: number;
  monthlyContribution: number;
  annualContribution: number;
}

function buildPositions(formData: FormData): Position[] {
  const {
    initialValue,
    monthlyContribution,
    annualMonthlyContributionAdjustment,
    annualContribution,
    annualContributionMonth,
    monthlyReturn,
    termInMonths,
  } = formData;
  const positions: Position[] = [
    {
      date: new Date(),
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
        (previous.annualContribution || 0)) *
      (1 + monthlyReturn);
    const currentMonthlyContribution =
      previous.date.getFullYear() === date.getFullYear()
        ? previous.monthlyContribution
        : previous.monthlyContribution *
          (1 + annualMonthlyContributionAdjustment);
    positions.push({
      date,
      partialBalance,
      monthlyContribution: currentMonthlyContribution,
      annualContribution:
        annualContribution > 0 && date.getMonth() === annualContributionMonth
          ? annualContribution
          : 0,
    });
  }
  return positions;
}

function formatToCurrency(value: number | null) {
  if (!value) {
    return null;
  }
  return value.toLocaleString(navigator.language, {
    notation: "compact",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function CompoundInterestCalculator() {
  const [isDark, setIsDark] = useState<boolean>(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark"),
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const { formData, updateFields } = useFormUrlState();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem(
      "compound-interest-calculator-theme",
      isDark ? "dark" : "light",
    );
  }, [isDark]);

  const positions = useMemo(() => buildPositions(formData), [formData]);

  const setMonthlyReturn = (value: number) =>
    updateFields({
      returnInputMode: "monthly",
      monthlyReturn: value,
      annualReturn: annualReturnFrom(value),
    });

  const setAnnualReturn = (value: number) =>
    updateFields({
      returnInputMode: "annual",
      annualReturn: value,
      monthlyReturn: monthlyReturnFrom(value),
    });

  const setTermInMonths = (value: number) =>
    updateFields({ termInMonths: Math.round(value) });

  const setTermInYears = (value: number) =>
    updateFields({ termInMonths: Math.round(value * 12) });

  const termInYears = Number((formData.termInMonths / 12).toFixed(2));
  const hasAnnualContribution = formData.annualContribution > 0;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 font-mono">
      <div className="container mx-auto px-4 py-6">
        <Dialog.Root open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <header className="flex justify-between items-center mb-6">
            <h1 className="uppercase font-bold text-2xl text-gray-900 dark:text-gray-100">
              Compound Interest Calculator
            </h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className={iconButtonClassName}
                title={isDark ? "Switch to light mode" : "Switch to dark mode"}
                aria-label={
                  isDark ? "Switch to light mode" : "Switch to dark mode"
                }
              >
                {isDark ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5"
                  >
                    <circle cx="12" cy="12" r="5" />
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5"
                  >
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
              </button>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  className={iconButtonClassName}
                  title={isDrawerOpen ? "Close options" : "Open options"}
                  aria-label={isDrawerOpen ? "Close options" : "Open options"}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5"
                  >
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </svg>
                </button>
              </Dialog.Trigger>
            </div>
          </header>

          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/20 dark:bg-black/40 z-20 data-[state=open]:animate-[dialog-overlay-show_300ms_ease-out] data-[state=closed]:animate-[dialog-overlay-hide_300ms_ease-out]" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed top-0 right-0 h-dvh w-full max-w-xs bg-white dark:bg-gray-800 shadow-xl dark:shadow-gray-950/50 z-30 flex flex-col overflow-hidden focus:outline-none data-[state=open]:animate-[dialog-content-show_300ms_ease-out] data-[state=closed]:animate-[dialog-content-hide_300ms_ease-out]"
            >
              <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700 shrink-0">
                <Dialog.Title className="text-lg font-semibold text-gray-800 dark:text-gray-200">
                  Options
                </Dialog.Title>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="p-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 focus:outline-none"
                    title="Close"
                  >
                    ✕
                  </button>
                </Dialog.Close>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-200 dark:divide-gray-700">
                <div className="px-4 py-4">
                  <InputComponent
                    label="Initial Value (in $)"
                    value={formData.initialValue}
                    onChange={(e) =>
                      updateFields({ initialValue: Number(e.target.value) })
                    }
                    type="number"
                    placeholder="e.g.: 15000"
                    step="1000"
                  />
                </div>

                <div className="px-4 py-4 space-y-3">
                  <h3 className="font-extrabold text-gray-900 dark:text-gray-100 uppercase tracking-wide">
                    Monthly Contribution
                  </h3>
                  <InputComponent
                    label="Value (in $)"
                    value={formData.monthlyContribution}
                    onChange={(e) =>
                      updateFields({
                        monthlyContribution: Number(e.target.value),
                      })
                    }
                    type="number"
                    placeholder="e.g.: 2200"
                    step="100"
                  />
                  <InputComponent
                    label="Annual Adjustment"
                    value={formData.annualMonthlyContributionAdjustment}
                    onChange={(e) =>
                      updateFields({
                        annualMonthlyContributionAdjustment: Number(
                          e.target.value,
                        ),
                      })
                    }
                    type="number"
                    placeholder="e.g.: 0.1"
                    step="0.1"
                  />
                </div>

                <div className="px-4 py-4 space-y-3">
                  <h3 className="font-extrabold text-gray-900 dark:text-gray-100 uppercase tracking-wide">
                    Annual Contribution
                  </h3>
                  <InputComponent
                    label="Value (in $)"
                    value={formData.annualContribution}
                    onChange={(e) =>
                      updateFields({
                        annualContribution: Number(e.target.value),
                      })
                    }
                    type="number"
                    placeholder="e.g.: 100000"
                    step="1000"
                  />
                  <SelectComponent
                    label="Month"
                    value={formData.annualContributionMonth}
                    onChange={(value) =>
                      updateFields({ annualContributionMonth: value })
                    }
                    options={monthNames}
                    disabled={!hasAnnualContribution}
                  />
                  <InputComponent
                    label="Annual Adjustment"
                    value={formData.annualYearlyContributionAdjustment}
                    onChange={(e) =>
                      updateFields({
                        annualYearlyContributionAdjustment: Number(
                          e.target.value,
                        ),
                      })
                    }
                    type="number"
                    placeholder="e.g.: 0.1"
                    step="0.1"
                    disabled={!hasAnnualContribution}
                  />
                </div>

                <div className="px-4 py-4 space-y-3">
                  <h3 className="font-extrabold text-gray-900 dark:text-gray-100 uppercase tracking-wide">
                    Return
                  </h3>
                  <InputComponent
                    label="Monthly"
                    value={formData.monthlyReturn}
                    onChange={(e) => setMonthlyReturn(Number(e.target.value))}
                    type="number"
                    placeholder="e.g.: 0.005"
                    step="0.001"
                  />
                  <InputComponent
                    label="Annual"
                    value={formData.annualReturn}
                    onChange={(e) => setAnnualReturn(Number(e.target.value))}
                    type="number"
                    placeholder="e.g.: 0.06"
                    step="0.01"
                  />
                </div>

                <div className="px-4 py-4 space-y-3">
                  <h3 className="font-extrabold text-gray-900 dark:text-gray-100 uppercase tracking-wide">
                    Term
                  </h3>
                  <InputComponent
                    label="Months"
                    value={formData.termInMonths}
                    onChange={(e) => setTermInMonths(Number(e.target.value))}
                    type="number"
                    placeholder="e.g.: 108"
                  />
                  <InputComponent
                    label="Years"
                    value={termInYears}
                    onChange={(e) => setTermInYears(Number(e.target.value))}
                    type="number"
                    placeholder="e.g.: 9"
                    step="0.5"
                  />
                </div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        {positions.length > 0 && (
          <table className="table-auto w-full text-gray-900 dark:text-gray-100">
            <thead>
              <tr className="border-b border-black dark:border-gray-500">
                <th className="text-center px-3">Date</th>
                <th className="text-right px-3">Partial Balance</th>
                <th className="text-right px-3">Monthly Contribution</th>
                {hasAnnualContribution && (
                  <th className="text-right px-3">Annual Contribution</th>
                )}
                <th className="text-right px-3">Total</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((position, index) => (
                <tr
                  key={index}
                  className={`border-b border-gray-200 dark:border-gray-700 hover:bg-gray-400 dark:hover:bg-gray-600 ${index % 2 === 0 ? "bg-gray-200 dark:bg-gray-800" : "bg-white dark:bg-gray-900"}`}
                >
                  <td className="text-center lowercase px-3">
                    {formatMonthYear(position.date)}
                  </td>
                  <td className="text-right px-3">
                    {formatToCurrency(position.partialBalance)}
                  </td>
                  <td className="text-right px-3">
                    {formatToCurrency(position.monthlyContribution)}
                  </td>
                  {hasAnnualContribution && (
                    <td className="text-right px-3">
                      {formatToCurrency(position.annualContribution ?? null)}
                    </td>
                  )}
                  <td className="text-right px-3">
                    {formatToCurrency(
                      position.partialBalance +
                        position.monthlyContribution +
                        (position.annualContribution || 0),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default CompoundInterestCalculator;
