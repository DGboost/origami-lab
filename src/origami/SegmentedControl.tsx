import React from "react";
import { Box, ButtonBase, type BoxProps, type SxProps, type Theme } from "@mui/material";

type SegmentOption<T> = { value: T; label: React.ReactNode };

export function SegmentedControl<T>({ options, value, onChange, optionSx = [], sx = [], ...props }: Omit<BoxProps, "onChange" | "children" | "role"> & {
  options: readonly SegmentOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  optionSx?: SxProps<Theme>;
}) {
  return (
    <Box {...props} role="group" sx={[{ display: "inline-flex", alignItems: "center", gap: "2px", p: "2px",
      width: "max-content", borderRadius: "999px", bgcolor: "action.hover" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {options.map((option) => {
        const selected = Object.is(value, option.value);
        return (
          <ButtonBase key={String(option.value)} type="button" aria-pressed={selected} disableRipple
            onClick={() => onChange(option.value)}
            sx={[{
              position: "relative", minWidth: 0, flexShrink: 0, p: "2px", border: 0, borderRadius: "999px",
              fontFamily: "inherit", fontSize: 12, fontWeight: 500, lineHeight: 1.5, whiteSpace: "nowrap", textTransform: "none",
              color: selected ? "text.primary" : "text.secondary",
              bgcolor: selected ? "background.paper" : "transparent",
              boxShadow: selected ? 1 : "none",
              transition: "background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease",
              "&:hover": { bgcolor: selected ? "background.paper" : "action.selected", boxShadow: selected ? 1 : "none" },
              "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
              "@media (pointer: coarse)": { minHeight: 44 },
            }, ...(Array.isArray(optionSx) ? optionSx : [optionSx])]}>
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center",
              height: "100%", px: 1.5, fontWeight: selected ? 700 : 500 }}>
              {option.label}
            </Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
