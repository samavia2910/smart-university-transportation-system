import { Navigate, Route, Routes } from "react-router-dom";

import Announcements from "../shared/Announcements.jsx";
import Profile from "../shared/Profile.jsx";
import { Buses, Fees, MyRequests, Schedules } from "./Lists.jsx";
import MyTransport from "./MyTransport.jsx";
import Overview from "./Overview.jsx";
import RequestTransport from "./RequestTransport.jsx";
import RoutesAndStops from "./RoutesAndStops.jsx";

export default function StudentPages() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="buses" element={<Buses />} />
      <Route path="routes" element={<RoutesAndStops />} />
      <Route path="schedules" element={<Schedules />} />
      <Route path="request" element={<RequestTransport />} />
      <Route path="my-requests" element={<MyRequests />} />
      <Route path="my-transport" element={<MyTransport />} />
      <Route path="fees" element={<Fees />} />
      <Route path="announcements" element={<Announcements />} />
      <Route path="profile" element={<Profile />} />
      <Route path="*" element={<Navigate to="/student" replace />} />
    </Routes>
  );
}
