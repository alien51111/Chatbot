"use client";

import React, { useState } from "react";
import { EyeIcon, EyeOffIcon } from "@/components/icons";

type PasswordInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  inputClassName?: string;
  toggleClassName?: string;
  wrapperClassName?: string;
};

export function PasswordInput({
  inputClassName,
  toggleClassName,
  wrapperClassName,
  id,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={wrapperClassName} style={{ position: "relative", width: "100%" }}>
      <input
        {...props}
        id={id}
        type={visible ? "text" : "password"}
        className={inputClassName}
        style={{
          width: "100%",
          boxSizing: "border-box",
          paddingInlineEnd: "2.5rem",
          ...(props.style ?? {}),
        }}
      />
      <button
        type="button"
        className={toggleClassName}
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        tabIndex={-1}
        style={{
          position: "absolute",
          insetInlineEnd: "0.625rem",
          top: "50%",
          transform: "translateY(-50%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          border: "none",
          background: "transparent",
          color: "#71717a",
          cursor: "pointer",
        }}
      >
        {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
      </button>
    </div>
  );
}
