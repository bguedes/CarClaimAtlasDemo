import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Card,
  CardMedia,
  CardContent,
  Modal,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import config from "../config";
import { useI18n } from "../i18n";
import CostBreakdown from "../CostBreakdown";

const MyClaimsView = () => {
  const { t, tr, money } = useI18n();
  const [claims, setClaims] = useState([]);
  const [open, setOpen] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState(null);

  const handleOpen = async (claim) => {
    // Open the modal with the selected claim
    setSelectedClaim(claim);
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  useEffect(() => {
    // Fetch unhandled claims from the endpoint
    const fetchClaims = async () => {
      const response = await fetch(`${config.API_BASE_URL}/unhandledClaims`);
      const data = await response.json();

      console.log("API Response:", data); // Diagnostic

      if (data.success && Array.isArray(data.result)) {
        setClaims(data.result);
      } else {
        console.error("Unexpected API response format:", data);
        setClaims([]);
      }
    };

    fetchClaims().catch(console.error); // Log errors to console
  }, []); // Empty dependency array means this effect runs once on mount

  return (
    <>
      <Box
        sx={{
          width: "90vw",
          height: "calc(100vh - 200px)",
          display: "flex",
          flexDirection: "column",
          overflow: "auto",
          backgroundColor: "#f0f2f5",
          borderRadius: "10px",
          margin: "auto",
          boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
          padding: 2,
        }}
      >
        <Typography variant="h4" component="h2" sx={{ mb: 4 }}>
          {t("myClaims")}
        </Typography>

        {claims.map((claim) => (
          <Card
            key={claim._id}
            sx={{
              display: "flex",
              mb: 2,
              maxWidth: 600,
              bgcolor: "background.paper",
              cursor: "pointer",
            }}
            onClick={() => handleOpen(claim)} // Open modal on click
          >
            <CardMedia
              component="img"
              sx={{ width: 151 }}
              image={`data:image/jpeg;base64,${claim.image_base64}`}
              alt={tr(claim.title)}
            />
            <Box sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
              <CardContent sx={{ flex: "1 0 auto" }}>
                <Typography component="div" variant="h5">
                  {tr(claim.title)}
                </Typography>
                <Typography component="div" variant="h5">
                  {claim.handled}
                </Typography>
              </CardContent>
            </Box>
          </Card>
        ))}
      </Box>
      <Modal
        open={open}
        onClose={handleClose}
        aria-labelledby="modal-modal-title"
        aria-describedby="modal-modal-description"
      >
        <Box
          sx={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: 560,
            maxWidth: "95vw",
            bgcolor: "background.paper",
            boxShadow: 24,
            p: 4,
            outline: "none",
            overflowY: "auto", // Ensure modal content is scrollable if it overflows
            maxHeight: "90vh", // Limit modal height to avoid going off screen
          }}
        >
          {/* Close Icon */}
          <IconButton
            aria-label={t("close")}
            onClick={handleClose}
            sx={{
              position: "absolute",
              right: 8,
              top: 8,
              color: (theme) => theme.palette.grey[500],
            }}
          >
            <CloseIcon />
          </IconButton>

          {selectedClaim && (
            <>
              <Typography id="modal-modal-title" variant="h6" component="h2">
                {tr(selectedClaim.title)}
              </Typography>
              <Typography id="modal-modal-description" sx={{ mt: 2 }}>
                {t("description")}: {tr(selectedClaim.description)}
              </Typography>
              <Typography id="modal-modal-description" sx={{ mt: 2 }}>
                {t("severity")}: {t(`severity_${selectedClaim.severity}`)}
              </Typography>
              {!selectedClaim.cost_breakdown && (
                <Typography sx={{ mt: 2 }}>
                  {t("costEstimate")}: {money(selectedClaim.cost_estimate)}
                </Typography>
              )}
              <Typography id="modal-modal-description" sx={{ mt: 2 }}>
                {t("approved")}: {t(selectedClaim.handled ? "yes" : "no")}
              </Typography>
              <CostBreakdown claim={selectedClaim} />
              {selectedClaim.damage_side && (
                <Typography sx={{ mt: 2 }}>
                  {t("damageSide")}: {t(`side_${selectedClaim.damage_side}`)}
                </Typography>
              )}
              <Box
                component="img"
                sx={{ mt: 2, maxWidth: "100%", height: "auto" }}
                src={`data:image/jpeg;base64,${selectedClaim.image_base64}`}
                alt={t("claimImage")}
              />
            </>
          )}
        </Box>
      </Modal>
    </>
  );
};

export default MyClaimsView;
