import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

export const MAX_TERM_IN_MONTHS = 1200;
const MONTHS_PER_YEAR = 12;
const MONTH_INDEX_MAX = 11;

const monthIndexSchema = z.number().int().min(0).max(MONTH_INDEX_MAX);
const nonNegativeSchema = z.number().finite().min(0);
const adjustmentSchema = z.number().finite().min(-1);
const returnSchema = z.number().finite().min(-1);
const termSchema = z.number().int().min(0).max(MAX_TERM_IN_MONTHS);
const returnInputModeSchema = z.enum(["monthly", "annual"]);

export const formDataSchema = z.object({
  startDate: z.date(),
  initialValue: nonNegativeSchema,
  monthlyContribution: nonNegativeSchema,
  monthlyContributionAdjustment: adjustmentSchema,
  monthlyContributionAdjustmentMonth: monthIndexSchema,
  annualContribution: nonNegativeSchema,
  annualContributionMonth: monthIndexSchema,
  returnInputMode: returnInputModeSchema,
  monthlyReturn: returnSchema,
  annualReturn: returnSchema,
  termInMonths: termSchema,
});

export type FormData = z.infer<typeof formDataSchema>;
export type FormField = keyof FormData;
export type FormPatch = Partial<FormData>;

const NUMERIC_FIELDS = [
  "initialValue",
  "monthlyContribution",
  "monthlyContributionAdjustment",
  "monthlyContributionAdjustmentMonth",
  "annualContribution",
  "annualContributionMonth",
  "termInMonths",
] as const satisfies readonly FormField[];

export function annualReturnFrom(monthlyReturn: number): number {
  return Math.pow(1 + monthlyReturn, MONTHS_PER_YEAR) - 1;
}

export function monthlyReturnFrom(annualReturn: number): number {
  return Math.pow(1 + annualReturn, 1 / MONTHS_PER_YEAR) - 1;
}

export function monthsToYears(termInMonths: number): number {
  return Number((termInMonths / MONTHS_PER_YEAR).toFixed(2));
}

export function yearsToMonths(termInYears: number): number {
  return Math.round(termInYears * MONTHS_PER_YEAR);
}

export function clampTermInMonths(termInMonths: number): number {
  if (!Number.isFinite(termInMonths)) {
    return 0;
  }
  return Math.min(Math.max(Math.round(termInMonths), 0), MAX_TERM_IN_MONTHS);
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getDefaultFormData(): FormData {
  return formDataSchema.parse({
    startDate: startOfToday(),
    initialValue: 1000000,
    monthlyContribution: 10000,
    monthlyContributionAdjustment: 0.1,
    monthlyContributionAdjustmentMonth: 0,
    annualContribution: 0,
    annualContributionMonth: 2,
    returnInputMode: "monthly",
    monthlyReturn: 0.01,
    annualReturn: annualReturnFrom(0.01),
    termInMonths: 120,
  });
}

const finiteNumberFromSearch = z
  .string()
  .transform((raw) => Number(raw))
  .pipe(z.number().finite());

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateParam(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const dateFromSearch = z.string().transform((raw, ctx) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) {
    ctx.addIssue({ code: "custom", message: "invalid date" });
    return z.NEVER;
  }
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  const isExactDate =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day;
  if (!isExactDate) {
    ctx.addIssue({ code: "custom", message: "invalid date" });
    return z.NEVER;
  }
  return date;
});

function createSearchSchema(defaults: FormData) {
  return z.object({
    startDate: dateFromSearch.catch(defaults.startDate),
    initialValue: finiteNumberFromSearch
      .pipe(nonNegativeSchema)
      .catch(defaults.initialValue),
    monthlyContribution: finiteNumberFromSearch
      .pipe(nonNegativeSchema)
      .catch(defaults.monthlyContribution),
    monthlyContributionAdjustment: finiteNumberFromSearch
      .pipe(adjustmentSchema)
      .catch(defaults.monthlyContributionAdjustment),
    monthlyContributionAdjustmentMonth: finiteNumberFromSearch
      .pipe(monthIndexSchema)
      .catch(defaults.monthlyContributionAdjustmentMonth),
    annualContribution: finiteNumberFromSearch
      .pipe(nonNegativeSchema)
      .catch(defaults.annualContribution),
    annualContributionMonth: finiteNumberFromSearch
      .pipe(monthIndexSchema)
      .catch(defaults.annualContributionMonth),
    monthlyReturn: finiteNumberFromSearch
      .pipe(returnSchema)
      .catch(defaults.monthlyReturn),
    annualReturn: finiteNumberFromSearch
      .pipe(returnSchema)
      .catch(defaults.annualReturn),
    termInMonths: finiteNumberFromSearch
      .pipe(termSchema)
      .catch(defaults.termInMonths),
  });
}

type SearchForm = z.infer<ReturnType<typeof createSearchSchema>>;

function withReturnMode(
  searchForm: SearchForm,
  params: URLSearchParams,
): FormData {
  if (params.has("annualReturn") && !params.has("monthlyReturn")) {
    return {
      ...searchForm,
      returnInputMode: "annual",
      monthlyReturn: monthlyReturnFrom(searchForm.annualReturn),
    };
  }
  return {
    ...searchForm,
    returnInputMode: "monthly",
    annualReturn: annualReturnFrom(searchForm.monthlyReturn),
  };
}

const LEGACY_PARAM_ALIASES: Record<string, FormField> = {
  annualMonthlyContributionAdjustment: "monthlyContributionAdjustment",
};

function readParam(params: URLSearchParams, field: FormField): string | null {
  const direct = params.get(field);
  if (direct !== null) {
    return direct;
  }
  const legacy = Object.keys(LEGACY_PARAM_ALIASES).find(
    (alias) => LEGACY_PARAM_ALIASES[alias] === field,
  );
  return legacy ? params.get(legacy) : null;
}

export function parseFormDataFromSearch(search: string): FormData {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const defaults = getDefaultFormData();
  const raw = Object.fromEntries(
    ["startDate", ...NUMERIC_FIELDS, "monthlyReturn", "annualReturn"].map(
      (field) => [field, readParam(params, field as FormField)],
    ),
  );
  const searchForm = createSearchSchema(defaults).parse(raw);
  return withReturnMode(searchForm, params);
}

export function serializeFormData(form: FormData): string {
  const defaults = getDefaultFormData();
  const params = new URLSearchParams();
  if (form.startDate.getTime() !== defaults.startDate.getTime()) {
    params.set("startDate", formatDateParam(form.startDate));
  }
  NUMERIC_FIELDS.forEach((field) => {
    if (form[field] !== defaults[field]) {
      params.set(field, String(form[field]));
    }
  });
  if (form.returnInputMode === "annual") {
    if (form.annualReturn !== defaults.annualReturn) {
      params.set("annualReturn", String(form.annualReturn));
    }
  } else if (form.monthlyReturn !== defaults.monthlyReturn) {
    params.set("monthlyReturn", String(form.monthlyReturn));
  }
  return params.toString();
}

export function replaceUrlSearch(search: string): void {
  const url = new URL(window.location.href);
  url.search = search;
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    window.history.replaceState(null, "", next);
  }
}

const formUrlStateSchema = z.object({
  formData: formDataSchema,
  updateFields: z.custom<(patch: FormPatch) => void>(
    (value) => typeof value === "function",
  ),
});

type FormUrlState = z.infer<typeof formUrlStateSchema>;

export function useFormUrlState(): FormUrlState {
  const [formData, setFormData] = useState<FormData>(() =>
    parseFormDataFromSearch(window.location.search),
  );

  useEffect(() => {
    replaceUrlSearch(serializeFormData(formData));
  }, [formData]);

  useEffect(() => {
    const onPopState = () => {
      setFormData(parseFormDataFromSearch(window.location.search));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const updateFields = useCallback((patch: FormPatch) => {
    setFormData((current) => {
      const next = formDataSchema.safeParse({ ...current, ...patch });
      return next.success ? next.data : current;
    });
  }, []);

  return { formData, updateFields };
}
