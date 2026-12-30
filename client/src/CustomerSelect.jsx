import React, { useEffect, useState } from "react";
import { MenuItem, TextField } from "@mui/material";
import config from "./config";
import { useI18n } from "./i18n";

// Stands in for the login of the policyholder
const CustomerSelect = ({ value, onChange, sx }) => {
  const { t } = useI18n();
  const [customers, setCustomers] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`${config.API_BASE_URL}/customers`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return response.json();
      })
      .then((data) => setCustomers(data.result))
      .catch((error) => {
        console.error("Failed to fetch customers:", error);
        setFailed(true);
      });
  }, []);

  return (
    <TextField
      select
      label={t("chooseInsured")}
      // Empty until the list is loaded: MUI warns about values without an option
      value={customers.length > 0 ? value : ""}
      onChange={(event) => onChange(event.target.value)}
      error={failed}
      helperText={failed && t("customersFailed")}
      sx={sx}
    >
      {customers.map(({ _id, name, vehicle }) => (
        <MenuItem key={_id} value={_id}>
          {name} – {vehicle.brand} {vehicle.model} ({vehicle.year})
        </MenuItem>
      ))}
    </TextField>
  );
};

export default CustomerSelect;
