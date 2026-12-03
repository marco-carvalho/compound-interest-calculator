import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

const monthIndexSchema = z.number().int().min(0).max(11);
const nonNegativeSchema = z.number().finite().min(0);
const adjustmentSchema = z.number().finite().min(-1);
const returnSchema = z.number().finite().min(-1);
const termSchema = z.number().int().min(0);
const returnInputModeSchema = z.enum(["monthly", "annual"]);

export const formDataSchema = z.object({
  initialValue: nonNegativeSchema,
  monthlyContribution: nonNegativeSchema,
  annualMonthlyContributionAdjustment: adjustmentSchema,
  annualContribution: nonNegativeSchema,
  annualContributionMonth: monthIndexSchema,
  annualYearlyContributionAdjustment: adjustmentSchema,
  returnInputMode: returnInputModeSchema,
  monthlyReturn: returnSchema,
  annualReturn: returnSchema,
  termInMonths: termSchema,
});

export type FormData = z.infer<typeof formDataSchema>;
export type FormField = keyof FormData;
export type FormPatch = Partial<FormData>;

const NUMERIC_FIELDS: readonly FormField[] = [
  "initialValue",
  "monthlyContribution",
  "annualMonthlyContributionAdjustment",
  "annualContribution",
  "annualContributionMonth",
  "annualYearlyContributionAdjustment",
  "termInMonths",
];

export function annualReturnFrom(monthlyReturn: number): number {
  return Math.pow(1 + monthlyReturn, 12) - 1;
}

export function monthlyReturnFrom(annualReturn: number): number {
  return Math.pow(1 + annualReturn, 1 / 12) - 1;
}

export function getDefaultFormData(): FormData {
  return formDataSchema.parse({
    initialValue: 1000000,
    monthlyContribution: 10000,
    annualMonthlyContributionAdjustment: 0.1,
    annualContribution: 0,
    annualContributionMonth: 2,
    annualYearlyContributionAdjustment: 0.1,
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

function createSearchSchema(defaults: FormData) {
  return z.object({
    initialValue: finiteNumberFromSearch
      .pipe(nonNegativeSchema)
      .catch(defaults.initialValue),
    monthlyContribution: finiteNumberFromSearch
      .pipe(nonNegativeSchema)
      .catch(defaults.monthlyContribution),
    annualMonthlyContributionAdjustment: finiteNumberFromSearch
      .pipe(adjustmentSchema)
      .catch(defaults.annualMonthlyContributionAdjustment),
    annualContribution: finiteNumberFromSearch
      .pipe(nonNegativeSchema)
      .catch(defaults.annualContribution),
    annualContributionMonth: finiteNumberFromSearch
      .pipe(monthIndexSchema)
      .catch(defaults.annualContributionMonth),
    annualYearlyContributionAdjustment: finiteNumberFromSearch
      .pipe(adjustmentSchema)
      .catch(defaults.annualYearlyContributionAdjustment),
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

export function parseFormDataFromSearch(search: string): FormData {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const defaults = getDefaultFormData();
  const raw = Object.fromEntries(
    [...NUMERIC_FIELDS, "monthlyReturn", "annualReturn"].map((field) => [
      field,
      params.get(field),
    ]),
  );
  const searchForm = createSearchSchema(defaults).parse(raw);
  return withReturnMode(searchForm, params);
}

export function serializeFormData(form: FormData): string {
  const defaults = getDefaultFormData();
  const params = new URLSearchParams();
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
