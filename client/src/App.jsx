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
import { PHONE, PHOTO_HEIGHT } from "./phoneLayout";
import { LANGUAGES } from "./translations";

// Set by smartphone.html: the app fills the whole screen of the phone, so its
// header leaves room for the clock, the camera and the battery.
const inPhone = new URLSearchParams(window.location.search).has("phone");
const phoneHeader = { pt: "44px", backgroundColor: "rgba(109, 171, 232, 0.85)" };

// Custom theme for overall app styling
const theme = createTheme({
  components: {
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: "rgb(109, 171, 232)",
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
          background: url('/accident-background.jpg') center / cover no-repeat;
        }
        ${PHONE} {
          /* Blurred copy of the photo to fill the rest of the screen */
          body::before {
            inset: -40px;
            filter: blur(22px) brightness(0.5);
          }
          body::after {
            content: "";
            position: fixed;
            top: ${inPhone ? 100 : 56}px; /* height of the header */
            left: 0;
            right: 0;
            height: ${PHOTO_HEIGHT};
            z-index: -1;
            background: url('/accident-background.jpg') center / cover no-repeat;
            mask-image: linear-gradient(#000 82%, transparent);
          }
        }
      `,
    },
    MuiButton: {
      styleOverrides: {
        root: {
          backgroundColor: "rgb(109, 171, 232)", // AppBar background color
          borderRadius: "20px", // Heavy rounded corners
          color: "#000", // Text color
          "&:hover": {
            backgroundColor: "rgb(99, 161, 222)", // Slightly darker on hover
          },
        },
      },
    },
  },
});

function App() {
  const [view, setView] = useState("home");
  // The policyholder using the app, kept from one screen to the next
  const [customerId, setCustomerId] = useState("");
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
        <CreateClaimView customerId={customerId} onCustomerChange={setCustomerId} />
      </ViewWrapper>
      <ViewWrapper in={view === "myClaims"}>
        <MyClaimsView customerId={customerId} onCustomerChange={setCustomerId} />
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
