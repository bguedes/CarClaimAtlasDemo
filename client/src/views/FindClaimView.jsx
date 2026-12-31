import React, { useState } from "react";
import {
  Box,
  Typography,
  Card,
  CardMedia,
  CardContent,
  Modal,
  IconButton,
  TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import config from "../config";
import { useI18n } from "../i18n";
import CostBreakdown from "../CostBreakdown";
import InsuredVehicle from "../InsuredVehicle";

const FindClaimView = () => {
  const { t, tr, money } = useI18n();
  const [claims, setClaims] = useState(null); // null: no search yet
  const [criteria, setCriteria] = useState([]);
  const [zones, setZones] = useState([]);
  const [heavyFirst, setHeavyFirst] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [similarClaims, setSimilarClaims] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearch = async (event) => {
    event.preventDefault();
    // Validate input
    if (!searchTerm.trim()) return;

    const requestBody = { searchTerm };

    try {
      const response = await fetch(`${config.API_BASE_URL}/findClaim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }

      const fetchedClaims = await response.json();
      //console.log(`findClaimView - fetchedClaims : ${fetchedClaims.result} similar claims`);
      setClaims(fetchedClaims.result);
      setCriteria(fetchedClaims.criteria);
      setZones(fetchedClaims.zones);
      setHeavyFirst(fetchedClaims.heavyFirst);
      setFailed(false);
    } catch (error) {
      console.error("Failed to fetch claims:", error);
      setClaims(null);
      setFailed(true);
    }
  };

  const handleOpen = async (claim) => {
    // Define the request body
    // An older claim is its own closest match: skip it
    const requestBody = claim.customer
      ? { embedding: claim.embedding, limit: 3 }
      : { embedding: claim.embedding, skip: 1, limit: 4 };

    try {
      //const response = await fetch(`${config.API_BASE_URL}/similarClaims`, {
      const response = await fetch(`${config.API_BASE_URL}/similarClaims`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }

      console.log(`findClaimView - handleOpen : ${response} similar claims`);

      const similarClaimsData = await response.json();
      console.log(similarClaimsData.result);
      console.log(`findClaimView - handleOpen : ${similarClaimsData.result} similar claims`);
      setSimilarClaims(similarClaimsData.result);
      // After successfully fetching similar claims, open the modal with the selected claim
      setSelectedClaim(claim);
      setOpen(true);
    } catch (error) {
      console.error("Failed to fetch similar claims:", error);
      // Handle error, e.g., show an error message or log it
    }
  };

  const handleClose = () => {
    setOpen(false);
  };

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
        <Box
          component="form"
          onSubmit={handleSearch}
          sx={{ display: "flex", justifyContent: "center", p: 2 }}
        >
          <TextField
            id="search-field"
            label={t("searchClaims")}
            variant="outlined"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ marginRight: 1, width: "100%" }}
          />
          <IconButton type="submit" aria-label={t("search")}>
            <SearchIcon />
          </IconButton>
        </Box>
        <Typography variant="h4" component="h2" sx={{ mb: 2 }}>
          {t("claims")}
        </Typography>
        {failed && <Typography color="error">{t("searchFailed")}</Typography>}
        {claims && criteria.length > 0 && (
          <Typography sx={{ mb: 2 }}>
            {t("searchCriteria", { criteria: criteria.join(", ") })}
          </Typography>
        )}
        {claims && zones.length > 0 && (
          <Typography sx={{ mb: 2 }}>
            {t("searchZone", { zone: zones.map((zone) => t(`zone_${zone}`)).join(", ") })}
          </Typography>
        )}
        {claims?.length > 0 && heavyFirst && (
          <Typography sx={{ mb: 2 }}>{t("searchHeavyFirst")}</Typography>
        )}
        {claims?.some(({ match }) => match) && (
          <Typography sx={{ mb: 2 }}>{t("searchHybrid")}</Typography>
        )}
        {claims?.length === 0 && <Typography>{t("noMatch")}</Typography>}

        {Array.isArray(claims) && claims.map((claim) => (
          <Card
            key={claim._id}
            sx={{
              display: "flex",
              mb: 2,
              minHeight: "150px",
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
                <InsuredVehicle customer={claim.customer} />
                {claim.match && (
                  <Typography variant="body2" color="text.secondary">
                    {t("searchRanks", {
                      meaning: claim.match.meaning || "–",
                      words: claim.match.words || "–",
                    })}
                  </Typography>
                )}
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
              <CostBreakdown claim={selectedClaim} />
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
        </Box>
      </Modal>
    </>
  );
};

export default FindClaimView;
