import { useId } from "react";
import type { ChangeEvent } from "react";
import * as Label from "@radix-ui/react-label";
import { z } from "zod";

const inputComponentPropsSchema = z.object({
  label: z.string(),
  value: z.number(),
  disabled: z.boolean().optional(),
  type: z.string().optional(),
  placeholder: z.string().optional(),
  step: z.string().optional(),
  min: z.string().optional(),
  max: z.string().optional(),
  onChange: z.custom<(e: ChangeEvent<HTMLInputElement>) => void>(
    (value) => typeof value === "function",
  ),
});

type InputComponentProps = z.infer<typeof inputComponentPropsSchema>;

function InputComponent({
  label,
  value,
  disabled = false,
  type = "text",
  placeholder = "",
  step = "",
  min = "0",
  max,
  onChange,
}: InputComponentProps) {
  const id = useId();

  return (
    <div>
      <Label.Root
        htmlFor={id}
        className="block font-medium text-gray-700 dark:text-gray-300"
      >
        {label}:
      </Label.Root>
      <input
        id={id}
        className={`h-6 border-b w-full focus:outline-none text-gray-500 dark:text-gray-400 bg-transparent ${disabled ? "bg-gray-300 dark:bg-gray-600 border-red-500" : "border-green-500"}`}
        value={value}
        onChange={onChange}
        disabled={disabled}
        type={type}
        placeholder={placeholder}
        step={step}
        min={min}
        max={max}
      />
    </div>
  );
}

export default InputComponent;
