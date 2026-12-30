import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Box, CssBaseline, ThemeProvider, createTheme, useMediaQuery } from "@mui/material";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import OrigamiWorkspace from "./origami/OrigamiWorkspace";

function App() {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = createTheme({
    palette: {
      mode: dark ? "dark" : "light",
      primary: { main: dark ? "#91b9ff" : "#2467d0" },
      background: { default: dark ? "#131314" : "#fbfaf9", paper: dark ? "#1c1d1f" : "#fff" },
    },
    typography: { fontFamily: '"Pretendard Variable", sans-serif' },
    shape: { borderRadius: 10 },
    components: { MuiButton: { defaultProps: { disableElevation: true } } },
  });

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <Box component="main" sx={{ p: 2 }}>
        <OrigamiWorkspace />
      </Box>
    </ThemeProvider>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
