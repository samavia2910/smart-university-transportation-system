import { lazy, Suspense } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { Empty, Loading } from "./components/ui.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import PublicLayout from "./layouts/PublicLayout.jsx";
import About from "./pages/public/About.jsx";
import Contact from "./pages/public/Contact.jsx";
import Home from "./pages/public/Home.jsx";
import Login from "./pages/public/Login.jsx";
import Register from "./pages/public/Register.jsx";

// Each dashboard is downloaded only by the people who use it.
const StudentPages = lazy(() => import("./pages/student/StudentPages.jsx"));
const AdminPages = lazy(() => import("./pages/admin/AdminPages.jsx"));
const DriverPages = lazy(() => import("./pages/driver/DriverPages.jsx"));

/** Sends visitors to log in and people with another role to their own dashboard. */
function RequireRole({ role }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />;
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;
  return <DashboardLayout />;
}

const page = (element) => <Suspense fallback={<Loading />}>{element}</Suspense>;

export default function App() {
  const { status, restore } = useAuth();
  if (status === "loading") return <Loading />;
  if (status === "offline") {
    return (
      <Empty icon="wifi-off" title="The server is not reachable">
        <p>You are still signed in. Check that the backend is running, then try again.</p>
        <button type="button" className="btn btn-primary" onClick={restore}>Try again</button>
      </Empty>
    );
  }
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="*" element={<Empty icon="signpost" title="Page not found"><Link to="/">Go to the home page</Link></Empty>} />
      </Route>
      <Route path="student" element={<RequireRole role="student" />}><Route path="*" element={page(<StudentPages />)} /><Route index element={page(<StudentPages />)} /></Route>
      <Route path="admin" element={<RequireRole role="admin" />}><Route path="*" element={page(<AdminPages />)} /><Route index element={page(<AdminPages />)} /></Route>
      <Route path="driver" element={<RequireRole role="driver" />}><Route path="*" element={page(<DriverPages />)} /><Route index element={page(<DriverPages />)} /></Route>
    </Routes>
  );
}
