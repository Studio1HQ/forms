import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"textarea">, "onChange" | "rows"> & { onChange: (text: string) => void };

/** A box for one line of text. When the text is long the box grows, so all of it can be read, but it never takes a line break. */
export function LineBox({ onChange, onKeyDown, ...rest }: Props) {
  return (
    <textarea
      {...rest}
      rows={1}
      onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, " "))}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
      }}
    />
  );
}
