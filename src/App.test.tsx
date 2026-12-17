import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { render } from "vitest-browser-react";
import App from "./App";
import { THEME_STORAGE_KEY } from "./themeKey";
import { annualReturnFrom, monthlyReturnFrom } from "./urlState";

const initialUrl = window.location.href;
const startDateSearch = "?startDate=2026-01-15";

function searchParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name);
}

function cellTexts(rowIndex: number): string[] {
  return page
    .getByRole("row")
    .nth(rowIndex)
    .getByRole("cell")
    .elements()
    .map((cell) => cell.textContent);
}

function annualContributionHeader(): Locator {
  return page.getByText("Annual Contribution", { exact: true });
}

function rowCount(): number {
  return page.getByRole("row").elements().length;
}

function spinbutton(name: string): Locator {
  return page
    .getByRole("dialog")
    .getByRole("spinbutton", { name, exact: true });
}

function combobox(name: string): Locator {
  return page.getByRole("dialog").getByRole("combobox", { name, exact: true });
}

async function renderApp(search: string): Promise<void> {
  window.history.replaceState(null, "", search);
  await render(<App />);
}

async function openOptions(search: string): Promise<void> {
  await renderApp(search);
  await page.getByRole("button", { name: "Open options" }).click();
}

async function closeOptions(): Promise<void> {
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

async function chooseOption(name: string, option: string): Promise<void> {
  await combobox(name).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

afterEach(() => {
  window.history.replaceState(null, "", initialUrl);
});

describe("projection table", () => {
  it("renders the default projection from the start date", async () => {
    await renderApp(startDateSearch);

    expect(rowCount()).toBe(122);
    expect(cellTexts(1)).toEqual(["jan/26", "1.00M", "10.00K", "1.01M"]);
    expect(cellTexts(2)).toEqual(["feb/26", "1.02M", "10.00K", "1.03M"]);
    await expect.element(annualContributionHeader()).not.toBeInTheDocument();
    expect(window.location.search).toBe(startDateSearch);
  });

  it("keeps the URL clean when every value is a default", async () => {
    await renderApp("?");

    expect(window.location.search).toBe("");
  });

  it("reloads the form when the browser history changes", async () => {
    await renderApp(startDateSearch);

    window.history.pushState(null, "", `${startDateSearch}&termInMonths=12`);
    window.dispatchEvent(new PopStateEvent("popstate"));

    await expect.poll(rowCount).toBe(14);
  });
});

describe("theme toggle", () => {
  it("starts light and toggles between dark and light", async () => {
    await renderApp(startDateSearch);
    const toggle = page.getByRole("button", { name: "Switch to dark mode" });

    await toggle.click();

    await expect
      .element(page.getByRole("button", { name: "Switch to light mode" }))
      .toBeInTheDocument();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await page.getByRole("button", { name: "Switch to light mode" }).click();

    await expect.element(toggle).toBeInTheDocument();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("starts dark when the stored theme is dark", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");

    await renderApp(startDateSearch);

    await expect
      .element(page.getByRole("button", { name: "Switch to light mode" }))
      .toBeInTheDocument();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("follows the document class when the stored theme is invalid", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "blue");
    document.documentElement.classList.add("dark");

    await renderApp(startDateSearch);

    await expect
      .element(page.getByRole("button", { name: "Switch to light mode" }))
      .toBeInTheDocument();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });
});

describe("options drawer", () => {
  it("opens and closes the drawer", async () => {
    await openOptions(startDateSearch);

    await expect
      .element(page.getByRole("dialog", { name: "Options" }))
      .toBeInTheDocument();
    await expect
      .element(page.getByTitle("Close options", { exact: true }))
      .toBeInTheDocument();

    await page.getByTitle("Close", { exact: true }).click();

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "Open options" }))
      .toBeInTheDocument();
  });

  it("updates the initial value", async () => {
    await openOptions(startDateSearch);

    await spinbutton("Initial Value (in $):").fill("5000");

    expect(searchParam("initialValue")).toBe("5000");
    await closeOptions();
    expect(cellTexts(1)).toEqual(["jan/26", "5.00K", "10.00K", "15.00K"]);
  });

  it("rejects a value outside the allowed range", async () => {
    await openOptions(startDateSearch);
    const initialValue = spinbutton("Initial Value (in $):");

    await initialValue.fill("-5");

    await expect.element(initialValue).toHaveValue(1000000);
    expect(searchParam("initialValue")).toBeNull();
  });

  it("updates the monthly contribution", async () => {
    await openOptions(startDateSearch);

    await spinbutton("Value (in $):").first().fill("0");

    expect(searchParam("monthlyContribution")).toBe("0");
    await closeOptions();
    expect(cellTexts(1)).toEqual(["jan/26", "1.00M", "", "1.00M"]);
  });

  it("disables the adjustment month without an adjustment", async () => {
    await openOptions(startDateSearch);

    await expect.element(combobox("Adjustment Month:")).toBeEnabled();

    await spinbutton("Annual Adjustment:").fill("0");

    expect(searchParam("monthlyContributionAdjustment")).toBe("0");
    await expect.element(combobox("Adjustment Month:")).toBeDisabled();
  });

  it("updates the adjustment month", async () => {
    await openOptions(startDateSearch);

    await chooseOption("Adjustment Month:", "june");

    expect(searchParam("monthlyContributionAdjustmentMonth")).toBe("5");
    await expect
      .element(combobox("Adjustment Month:"))
      .toHaveTextContent("june");
  });

  it("adds the annual contribution in the chosen month", async () => {
    await openOptions(startDateSearch);

    await expect.element(combobox("Month:")).toBeDisabled();

    await spinbutton("Value (in $):").last().fill("12000");
    await chooseOption("Month:", "december");

    expect(searchParam("annualContribution")).toBe("12000");
    expect(searchParam("annualContributionMonth")).toBe("11");
    await closeOptions();
    await expect.element(annualContributionHeader()).toBeInTheDocument();
    expect(cellTexts(2)).toEqual(["feb/26", "1.02M", "10.00K", "", "1.03M"]);
    expect(cellTexts(12)).toEqual([
      "dec/26",
      "1.23M",
      "10.00K",
      "12.00K",
      "1.25M",
    ]);
  });

  it("derives the annual return from the monthly return", async () => {
    await openOptions(startDateSearch);

    await spinbutton("Monthly:").fill("0.02");

    expect(searchParam("monthlyReturn")).toBe("0.02");
    await expect
      .element(spinbutton("Annual:"))
      .toHaveValue(annualReturnFrom(0.02));
  });

  it("derives the monthly return from the annual return", async () => {
    await openOptions(startDateSearch);

    await spinbutton("Annual:").fill("0.1");

    expect(searchParam("annualReturn")).toBe("0.1");
    expect(searchParam("monthlyReturn")).toBeNull();
    await expect
      .element(spinbutton("Monthly:"))
      .toHaveValue(monthlyReturnFrom(0.1));
  });

  it("updates the term in months", async () => {
    await openOptions(startDateSearch);

    await spinbutton("Months:").fill("24");

    expect(searchParam("termInMonths")).toBe("24");
    await expect.element(spinbutton("Years:")).toHaveValue(2);
    await closeOptions();
    expect(rowCount()).toBe(26);
  });

  it("updates the term in years and caps it at the maximum", async () => {
    await openOptions(startDateSearch);

    await spinbutton("Years:").fill("1.5");

    await expect.element(spinbutton("Months:")).toHaveValue(18);

    await spinbutton("Years:").fill("200");

    await expect.element(spinbutton("Months:")).toHaveValue(1200);
    expect(searchParam("termInMonths")).toBe("1200");
  });
});
