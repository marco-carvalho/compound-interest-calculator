import { useId } from "react";
import type { ChangeEvent } from "react";
import * as Label from "@radix-ui/react-label";
import { z } from "zod";

const inputComponentPropsSchema = z.object({
  label: z.string(),
  value: z.number(),
  type: z.string().optional(),
  placeholder: z.string().optional(),
  step: z.string().optional(),
  min: z.string().optional(),
  max: z.string().optional(),
  onChange: z.custom<(e: ChangeEvent<HTMLInputElement>) => void>(),
});

type InputComponentProps = z.infer<typeof inputComponentPropsSchema>;

function InputComponent({
  label,
  value,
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
        className="h-6 border-b w-full focus:outline-none text-gray-500 dark:text-gray-400 bg-transparent border-green-500"
        value={value}
        onChange={onChange}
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
