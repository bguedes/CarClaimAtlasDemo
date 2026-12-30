import React from "react";
import { Typography } from "@mui/material";
import { useI18n } from "./i18n";

// Older claims have no customer.
const InsuredVehicle = ({ customer }) => {
  const { t } = useI18n();
  if (!customer) return null;
  return (
    <Typography sx={{ mt: 2 }}>
      {t("insured")}: {customer.name} – {customer.vehicle.brand}{" "}
      {customer.vehicle.model} ({customer.vehicle.year})
    </Typography>
  );
};

export default InsuredVehicle;
