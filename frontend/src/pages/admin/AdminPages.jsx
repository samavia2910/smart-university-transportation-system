import { Navigate, Route, Routes } from "react-router-dom";

import Profile from "../shared/Profile.jsx";
import { ManageBuses, ManagePickupPoints, ManageRoutes, ManageSchedules } from "./Fleet.jsx";
import { ManageAnnouncements, Messages } from "./Communication.jsx";
import Overview from "./Overview.jsx";
import { ManageAssignments, ManageDrivers, ManageFees, ManageStudents } from "./People.jsx";
import Reports from "./Reports.jsx";
import ManageRequests from "./Requests.jsx";

export default function AdminPages() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="requests" element={<ManageRequests />} />
      <Route path="assignments" element={<ManageAssignments />} />
      <Route path="students" element={<ManageStudents />} />
      <Route path="drivers" element={<ManageDrivers />} />
      <Route path="buses" element={<ManageBuses />} />
      <Route path="routes" element={<ManageRoutes />} />
      <Route path="pickup-points" element={<ManagePickupPoints />} />
      <Route path="schedules" element={<ManageSchedules />} />
      <Route path="fees" element={<ManageFees />} />
      <Route path="announcements" element={<ManageAnnouncements />} />
      <Route path="messages" element={<Messages />} />
      <Route path="reports" element={<Reports />} />
      <Route path="profile" element={<Profile />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
