import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import AdminRoute from "./AdminRoute";
import AuthRoute from "./AuthRoute";
import HelpRoute from "./HelpRoute";
import PositionsRoute from "./PositionsRoute";
import StrategiesRoute from "./StrategiesRoute";
import TerminalRoute from "./TerminalRoute";
import TradeLogRoute from "./TradeLogRoute";

export function RootRouter(): React.ReactElement {
  return (
    <Routes>
      <Route path="/auth" element={<AuthRoute />} />
      <Route path="/terminal" element={<TerminalRoute />} />
      <Route path="/strategies" element={<StrategiesRoute />} />
      <Route path="/positions" element={<PositionsRoute />} />
      <Route path="/trade-log" element={<TradeLogRoute />} />
      <Route path="/help" element={<HelpRoute />} />
      <Route path="/admin" element={<AdminRoute />} />
      <Route path="*" element={<Navigate to="/terminal" replace />} />
    </Routes>
  );
}

