import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import InputComponent from "./InputComponent";

describe("InputComponent", () => {
  it("renders a text input by default and reports changes", async () => {
    const onChange = vi.fn();
    await render(<InputComponent label="Name" value={1} onChange={onChange} />);
    const input = page.getByRole("textbox", { name: "Name:" });

    await expect.element(input).toHaveAttribute("min", "0");

    await input.fill("12");

    expect(onChange).toHaveBeenCalledOnce();
  });
});
