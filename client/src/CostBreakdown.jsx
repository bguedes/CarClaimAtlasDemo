import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { useI18n } from "./i18n";

const AMOUNTS = ["part_cost", "labour_cost", "paint_cost", "total"];

// Vehicle and cost details. Older claims have neither.
const CostBreakdown = ({ claim }) => {
  const { t, tr, money } = useI18n();
  const { customer, cost_breakdown: lines } = claim;

  return (
    <>
      {customer && (
        <Typography sx={{ mt: 2 }}>
          {t("insured")}: {customer.name} – {customer.vehicle.brand}{" "}
          {customer.vehicle.model} ({customer.vehicle.year})
        </Typography>
      )}
      {lines && (
        <>
          <Table size="small" sx={{ mt: 2, "& th, & td": { px: 0.5 } }}>
            <TableHead>
              <TableRow>
                <TableCell>{t("part")}</TableCell>
                {AMOUNTS.map((amount) => (
                  <TableCell key={amount} align="right">
                    {t(amount)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {lines.map((line) => (
                <TableRow key={line.part}>
                  <TableCell>
                    {tr(line.label)} ({t(`action_${line.action}`)})
                  </TableCell>
                  {AMOUNTS.map((amount) => (
                    <TableCell key={amount} align="right">
                      {money(line[amount])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              <TableRow>
                <TableCell colSpan={AMOUNTS.length}>
                  <strong>{t("costEstimate")}</strong>
                </TableCell>
                <TableCell align="right">
                  <strong>{money(claim.cost_estimate)}</strong>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          <Typography variant="caption">{t("demoPrices")}</Typography>
        </>
      )}
    </>
  );
};

export default CostBreakdown;
