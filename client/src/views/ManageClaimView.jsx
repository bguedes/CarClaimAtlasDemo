import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Card,
  CardMedia,
  CardContent,
  Modal,
  IconButton,
  Button,
  Snackbar,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useI18n } from "../i18n";
import CostBreakdown from "../CostBreakdown";

const ManageClaimView = () => {
  const { t, tr, money } = useI18n();
  const [claims, setClaims] = useState([]);
  const [open, setOpen] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [similarClaims, setSimilarClaims] = useState([]);
  const [openSnackbar, setOpenSnackbar] = useState(false);

  const handleApplyEstimate = async () => {
    handleClose();

    try {
      //const response = await fetch(`${config.API_BASE_URL}/updateClaim`, {
      const response = await fetch(`http://localhost:9090/api/updateClaim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: selectedClaim._id }),
      });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      const data = await response.json();
      console.log("Claim updated successfully:", data);
      setClaims([]);

      setOpenSnackbar(true); // Opens the Snackbar with a success message
    } catch (error) {
      console.error("Error updating the claim:", error);
    }
  };

  const handleSnackbarClose = (event, reason) => {
    if (reason === "clickaway") {
      return;
    }
    setOpenSnackbar(false);
  };

  const handleOpen = async (claim) => {

    console.error("ManageClaim - handleOpen - claim :", claim);
    const requestBody = { embedding: claim.embedding, skip: 0, limit: 3 };

    console.error("ManageClaim - handleOpen - embedding :", requestBody);

    try {
      //const response = await fetch(`${config.API_BASE_URL}/similarClaims`);
      const response = await fetch(`http://localhost:9090/api/similarClaims`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ embedding: requestBody.embedding, skip: requestBody.skip, limit: requestBody.limit }),
      });

      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }

      const unhandledClaimsData = await response.json();
      const unhandledClaim = unhandledClaimsData.result;
      console.log(unhandledClaim);
      setSimilarClaims(unhandledClaim);
      // After successfully fetching similar claims, open the modal with the selected claim
      setSelectedClaim(claim);
      setOpen(true);
    } catch (error) {
      console.error("Failed to fetch similar claims:", error);
    }
  };

  const handleClose = () => {
    setOpen(false);
  };

  useEffect(() => {
    // Fetch unhandled claims from the endpoint
    const fetchClaims = async () => {
      //const response = await fetch(`${config.API_BASE_URL}/api/unhandledClaims`);
      const response = await fetch(`http://localhost:9090/api/unhandledClaims`);
      const data = await response.json();

      const claim = data.result;
      // Filter to only include claims where handled === false
      console.log("API Response claim :", claim); // Diagnostic
      const unhandledClaims = claim.filter((claim) => claim.handled === false);

      // Update state with the filtered list of unhandled claims
      setClaims(unhandledClaims);
    };

    fetchClaims().catch(console.error); // Log errors to console
  }, []); // Empty dependency array means this effect runs once on mount

  // Nothing to approve when the AI found no damaged part
  const hasEstimate = selectedClaim?.cost_breakdown?.length !== 0;

  let averageCostEstimate = 0;
  if (similarClaims.length > 0) {
    averageCostEstimate =
      similarClaims.reduce((acc, claim) => acc + claim.cost_estimate, 0) /
      similarClaims.length;
  }

  return (
    <>
      <Box
        sx={{
          width: "90vw",
          maxWidth: "100%", // stay inside the centred container on wide screens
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
          {t("unhandledClaims")}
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
              <Box
                component="img"
                sx={{ mt: 2, maxWidth: "100%", height: "auto" }}
                src={`data:image/jpeg;base64,${selectedClaim.image_base64}`}
                alt={t("claimImage")}
              />
            </>
          )}
          {/* Similar Claims Section */}
          <Typography variant="h6" sx={{ mt: 4 }}>
            {t("similarClaims")}
          </Typography>
          {similarClaims && (
            <>
              {similarClaims.map((claim, index) => (
                <Box
                  key={index}
                  sx={{ display: "flex", mt: 2, alignItems: "center" }}
                >
                  <CardMedia
                    component="img"
                    sx={{ width: 88, height: 88, mr: 2 }}
                    image={`data:image/jpeg;base64,${claim.image_base64}`}
                    alt={tr(claim.title)}
                  />
                  <Box>
                    <Typography variant="subtitle1">{tr(claim.title)}</Typography>
                    <Typography variant="body2">
                      {t("costEstimate")}: {money(claim.cost_estimate)}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </>
          )}
          {/* Average Cost Estimate Section */}
          <Typography variant="h6" sx={{ mt: 4 }}>
            {t("suggestedEstimate")}
          </Typography>
          {selectedClaim && <CostBreakdown claim={selectedClaim} />}
          <Typography variant="body1" sx={{ mt: 2 }}>
            {t("averageEstimate", { cost: money(averageCostEstimate) })}
          </Typography>
          {/* Apply Estimate Button */}
          <Box sx={{ display: "flex", justifyContent: "center" }}>
            <Button
              variant="contained"
              sx={{ width: "100%" }} // Makes the button wide
              onClick={handleApplyEstimate} // Closes the modal
              disabled={!hasEstimate}
            >
              {t("applyEstimate")}
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Snackbar for the toast message */}
      <Snackbar
        open={openSnackbar}
        autoHideDuration={6000} // Duration in milliseconds
        onClose={handleSnackbarClose}
        message={t("estimateSaved")}
        action={
          <Button color="inherit" size="small" onClick={handleSnackbarClose}>
            {t("close")}
          </Button>
        }
      />
    </>
  );
};

export default ManageClaimView;
