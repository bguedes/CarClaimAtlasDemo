import React, { useState } from "react";
import {
  CssBaseline,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import HomeView from "./views/HomeView";
import CreateClaimView from "./views/CreateClaimView";
import ViewWrapper from "./views/ViewWrapper"; // Import the ViewWrapper
import HomeIcon from "@mui/icons-material/Home"; // Import the Home icon for the button
import ManageClaimView from "./views/ManageClaimView";
import FindClaimView from "./views/FindClaimView";
import MyClaimsView from "./views/MyClaimsView";
import { useI18n } from "./i18n";
import { LANGUAGES } from "./translations";

// Set by smartphone.html: the app fills the whole screen of the phone, so its
// header leaves room for the clock, the camera and the battery.
const inPhone = new URLSearchParams(window.location.search).has("phone");
const phoneHeader = { pt: "44px", backgroundColor: "rgba(108, 232, 117, 0.85)" };

// Custom theme for overall app styling
const theme = createTheme({
  components: {
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: "rgb(108, 232, 117)",
        },
      },
    },
    MuiCssBaseline: {
      styleOverrides: `
        /* A fixed layer, not "background-attachment: fixed": the latter is
           unreliable inside the scaled frame of smartphone.html */
        body::before {
          content: "";
          position: fixed;
          inset: 0;
          z-index: -1;
          background: url('/background.jpg') center / cover no-repeat;
        }
        /* A phone only shows a third of the width: keep the driver filling in
           the form and the damaged car */
        @media (orientation: portrait) {
          body::before { background-position: 56% center; }
        }
      `,
    },
    MuiButton: {
      styleOverrides: {
        root: {
          backgroundColor: "rgb(108, 232, 117)", // AppBar background color
          borderRadius: "20px", // Heavy rounded corners
          color: "#000", // Text color
          "&:hover": {
            backgroundColor: "rgb(98, 222, 107)", // Slightly darker on hover
          },
        },
      },
    },
  },
});

function App() {
  const [view, setView] = useState("home");
  const { lang, setLang, t } = useI18n();

  const handleChangeView = (viewName) => {
    setView(viewName);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppBar position="static" sx={inPhone ? phoneHeader : undefined}>
        <Toolbar>
          {/* Home Button */}
          <IconButton
            edge="start"
            color="#000"
            aria-label={t("home")}
            onClick={() => handleChangeView("home")}
          >
            <HomeIcon />
          </IconButton>
          <Typography
            variant="h6"
            component="div"
            sx={{ flexGrow: 1, textAlign: "center", color: "black" }}
          >
            Clairoute Assurances
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={lang}
            aria-label={t("language")}
            onChange={(event, value) => value && setLang(value)}
          >
            {LANGUAGES.map((code) => (
              <ToggleButton key={code} value={code}>
                {code}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Toolbar>
      </AppBar>

      <ViewWrapper in={view === "home"}>
        <HomeView onNavigate={handleChangeView} />
      </ViewWrapper>

      <ViewWrapper in={view === "createClaim"}>
        <CreateClaimView />
      </ViewWrapper>
      <ViewWrapper in={view === "myClaims"}>
        <MyClaimsView />
      </ViewWrapper>

      <ViewWrapper in={view === "manageClaim"}>
        <ManageClaimView />
      </ViewWrapper>
      <ViewWrapper in={view === "findClaim"}>
        <FindClaimView />
      </ViewWrapper>
    </ThemeProvider>
  );
}

export default App;
