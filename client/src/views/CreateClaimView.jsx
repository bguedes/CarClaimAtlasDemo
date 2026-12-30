import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Typography,
  Button,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  keyframes,
} from "@mui/material";
import PhotoCamera from "@mui/icons-material/PhotoCamera"; // Import an icon for the upload button
import config from "../config";
import { useI18n } from "../i18n";
import CostBreakdown from "../CostBreakdown";

const SIDES = ["left", "right", "center"];

const CreateClaimView = () => {
  const { t, tr, money } = useI18n();
  const [image, setImage] = useState(null);
  // Initialize the messages state as an empty array
  const [messages, setMessages] = useState([]);
  const messagesEndRef = useRef(null);
  const [showSubmissionOptions, setShowSubmissionOptions] = useState(false);
  const [suggestedClaim, setSuggestedClaim] = useState(null);
  const [damageSide, setDamageSide] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [customersFailed, setCustomersFailed] = useState(false);

  useEffect(() => {
    fetch(`${config.API_BASE_URL}/customers`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return response.json();
      })
      .then((data) => setCustomers(data.result))
      .catch((error) => {
        console.error("Failed to fetch customers:", error);
        setCustomersFailed(true);
      });
  }, []);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, showSubmissionOptions]);

  const handleSubmissionResponse = async (response) => {
    // Hide the buttons after selection
    setShowSubmissionOptions(false);

    if (response === "yes" && suggestedClaim) {
      // Process affirmative response
      console.log("Claim submission initiated.");
      console.log("suggestedClaim : ", suggestedClaim);
      try {
        //const response = await fetch(`${config.API_BASE_URL}/api/createClaim`, {
        const response = await fetch(`http://localhost:9090/api/submitClaim`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...suggestedClaim, damage_side: damageSide }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        console.log("Claim submission successful:", result);

        // Inform the user that the claim creation is in progress
        setTimeout(() => {
          addMessage({ sender: "System", key: "submitted" });
        }, 400);
      } catch (error) {
        console.error("Claim submission failed:", error);
        addMessage({ sender: "System", key: "submitFailed" });
        setShowSubmissionOptions(true);
      }
    } else {
      // Handle negative response
      console.log("Claim submission cancelled.");
      setImage(null);
      setMessages([]);
      setSuggestedClaim(null);
      setDamageSide(null);
    }
  };

  const slideUp = keyframes`
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
`;

  const slideIn = keyframes`
  from {
    transform: translateY(20px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
`;

  const getSuggestedClaim = async (base64Image) => {
    try {
      //const response = await fetch(`${config.API_BASE_URL}/createClaim`, {
      const response = await fetch(`http://localhost:9090/api/createClaim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          //base64Image.replace("data:image/jpeg;base64,", "")
          image: base64Image,
          customer_id: customerId,
        }),
      });

      //console.log("base64Image : ", base64Image);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data; // Returns the response from the endpoint
    } catch (error) {
      console.error("Error fetching suggested claim:", error);
      throw error; // Rethrow or handle error as needed
    }
  };

  const handleImageChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Create a new FileReader instance
      const reader = new FileReader();

      // Define what happens on file load
      reader.onload = function (loadEvent) {
        const base64Image = loadEvent.target.result;
        setImage(base64Image); // You might want to display the image as a preview or directly in the chat

        addMessage({ sender: "System", key: "imageUploaded" });
        addMessage({ sender: "User", image: base64Image });
        addMessage({ sender: "System", key: "processing" });

        getSuggestedClaim(base64Image)
          .then((result) => {
            result.image_base64 = base64Image.replace(/^data:[^,]*,/, "");
            setSuggestedClaim(result);
            addMessage({ sender: "System", claim: result });
            addMessage({ sender: "System", key: "askSide" });
            setShowSubmissionOptions(true);
          })
          .catch((e) => {
            addMessage({
              sender: "System",
              key: "createFailed",
              params: { error: e.message },
            });
            setImage(null); // lets the user try again
          });
      };

      // Read the file as a Data URL (base64 encoded string)
      reader.readAsDataURL(file);
    }
  };

  // Messages hold translation keys, not text: they follow the selected language
  const addMessage = (message) => {
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setMessages((prevMessages) => [...prevMessages, { ...message, time }]);
  };

  const messageText = ({ sender, time, key, params, claim }) => {
    const header = t("messageHeader", { sender: t(`sender${sender}`), time });
    if (!claim) return header + t(key, params);
    return `${header}${t("suggestedClaim")}

${t("title")}: ${tr(claim.title)}

${t("description")}: ${tr(claim.description)}

${t("severity")}: ${t(`severity_${claim.severity}`)}`;
  };

  return (
    <>
      <Box
        sx={{
          width: "90vw",
          height: "calc(100vh - 200px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          backgroundColor: "#f0f2f5",
          borderRadius: "10px",
          margin: "auto",
          boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
        }}
      >
        {/* Chat messages area */}
        <Box
          sx={{
            width: "100%",
            overflowY: "auto",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            flex: 1,
          }}
        >
          {messages.map((msg, index) => {
            return !msg.image ? (
              <Box
                key={index}
                sx={{
                  alignSelf: msg.sender === "User" ? "end" : "start",
                  backgroundColor: "#ffffff",
                  padding: "8px",
                  borderRadius: "10px",
                  animation: `${slideIn} 0.3s ease-out forwards`,
                  whiteSpace: "pre-wrap", // Preserves whitespace and line breaks
                }}
              >
                {messageText(msg)}
                {msg.claim && (
                  <>
                    <CostBreakdown claim={msg.claim} />
                    {msg.claim.similar_average !== null && (
                      <Typography sx={{ mt: 1 }}>
                        {t("averageEstimate", {
                          cost: money(msg.claim.similar_average),
                        })}
                      </Typography>
                    )}
                  </>
                )}
              </Box>
            ) : (
              <Box
                key={index}
                sx={{
                  display: "flex",
                  justifyContent:
                    msg.sender === "User" ? "flex-end" : "flex-start",
                  padding: "8px",
                }}
              >
                <img
                  src={msg.image}
                  alt={t("claimImage")}
                  style={{
                    maxWidth: "90%",
                    maxHeight: "200px",
                    borderRadius: "10px",
                  }}
                />
              </Box>
            );
          })}
          <div ref={messagesEndRef} />
          {/* Image upload button, shown if no image has been selected */}
          {!image && (
            <Box
              sx={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <TextField
                select
                label={t("chooseInsured")}
                value={customerId}
                onChange={(event) => setCustomerId(event.target.value)}
                error={customersFailed}
                helperText={customersFailed && t("customersFailed")}
                sx={{ width: 380, maxWidth: "80vw", mb: 3 }}
              >
                {customers.map(({ _id, name, vehicle }) => (
                  <MenuItem key={_id} value={_id}>
                    {name} – {vehicle.brand} {vehicle.model} ({vehicle.year})
                  </MenuItem>
                ))}
              </TextField>
              <input
                disabled={!customerId}
                accept="image/*"
                style={{ display: "none" }}
                id="raised-button-file"
                type="file"
                onChange={handleImageChange}
              />
              <label htmlFor="raised-button-file">
                <Button
                  variant="contained"
                  component="span"
                  disabled={!customerId}
                  startIcon={<PhotoCamera />}
                  sx={{ mb: 1 }}
                >
                  {t("uploadImage")}
                </Button>
              </label>
              <Typography variant="caption" sx={{ textAlign: "center" }}>
                {t("uploadHint")}
              </Typography>
            </Box>
          )}
          {/* Damaged side, then Yes and No buttons */}
          {showSubmissionOptions && (
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
                animation: `${slideUp} 0.5s ease-out forwards`,
                padding: "10px",
              }}
            >
              <ToggleButtonGroup
                exclusive
                value={damageSide}
                aria-label={t("damageSide")}
                onChange={(event, side) => side && setDamageSide(side)}
                sx={{ backgroundColor: "#ffffff" }}
              >
                {SIDES.map((side) => (
                  <ToggleButton key={side} value={side}>
                    {t(`side_${side}`)}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography>{t("askSubmit")}</Typography>
              <Box sx={{ display: "flex", width: "100%", gap: "10px" }}>
                <Button
                  variant="contained"
                  color="success"
                  size="large"
                  sx={{ width: "100%" }}
                  disabled={!damageSide}
                  onClick={() => handleSubmissionResponse("yes")}
                >
                  {t("yes")}
                </Button>
                <Button
                  variant="contained"
                  color="error"
                  size="large"
                  sx={{ width: "100%" }}
                  onClick={() => handleSubmissionResponse("no")}
                >
                  {t("no")}
                </Button>
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </>
  );
};

export default CreateClaimView;
