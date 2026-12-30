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
import InsuredVehicle from "../InsuredVehicle";
import CustomerSelect from "../CustomerSelect";

const MyClaimsView = ({ customerId, onCustomerChange }) => {
  const { t, tr } = useI18n();
  const [claims, setClaims] = useState(null); // null: not loaded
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
    if (!customerId) return undefined;
    let current = true; // ignores a late answer for another policyholder

    const fetchClaims = async () => {
      const response = await fetch(
        `${config.API_BASE_URL}/unhandledClaims?customer_id=${encodeURIComponent(customerId)}`
      );
      const data = await response.json();

      if (!current) return;

      if (data.success && Array.isArray(data.result)) {
        setClaims(data.result);
      } else {
        console.error("Unexpected API response format:", data);
        setClaims([]);
      }
    };

    setClaims(null);
    fetchClaims().catch(console.error); // Log errors to console
    return () => {
      current = false;
    };
  }, [customerId]);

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
        <Typography variant="h4" component="h2" sx={{ mb: 3 }}>
          {t("myClaims")}
        </Typography>
        <CustomerSelect
          value={customerId}
          onChange={onCustomerChange}
          sx={{ width: "100%", maxWidth: 600, mb: 3, flexShrink: 0 }}
        />
        {claims?.length === 0 && <Typography>{t("noClaims")}</Typography>}

        {claims?.map((claim) => (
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
              <Typography id="modal-modal-description" sx={{ mt: 2 }}>
                {t("approved")}: {t(selectedClaim.handled ? "yes" : "no")}
              </Typography>
              <InsuredVehicle customer={selectedClaim.customer} />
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
