import React from "react";
import { Button, Box, Divider } from "@mui/material";
import { useI18n } from "../i18n";

const dividerStyle = {
  width: "100%",
  color: "#fff", 
  fontWeight: "bold", 
  background: "transparent", 
  fontSize: "1.2rem", 
  textShadow: "0 1px 6px rgba(0,0,0,0.30)", 
};


const HomeView = ({ onNavigate }) => {
  const { t } = useI18n();
  return (
  <Box
    sx={{
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      gap: 2, // Spacing between buttons
    }}
  >
    <Divider style={dividerStyle}>{t("user")}</Divider>
    <Button
      variant="contained"
      size="large"
      sx={{ width: "100%" }}
      onClick={() => onNavigate("createClaim")}
    >
      {t("createClaim")}
    </Button>
    <Button
      variant="contained"
      size="large"
      sx={{ width: "100%" }}
      onClick={() => onNavigate("myClaims")}
    >
      {t("myClaims")}
    </Button>
    <Divider style={dividerStyle}>{t("admin")}</Divider>
    <Button
      variant="contained"
      size="large"
      sx={{ width: "100%" }}
      onClick={() => onNavigate("manageClaim")}
    >
      {t("handleClaim")}
    </Button>
    <Button
      variant="contained"
      size="large"
      sx={{ width: "100%" }}
      onClick={() => onNavigate("findClaim")}
    >
      {t("findClaim")}
    </Button>

  </Box>
  );
};

export default HomeView;
