import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";
import { date } from "../services/format.js";
import useApi from "../services/useApi.js";
import { Brand } from "./PublicLayout.jsx";

const MENUS = {
  student: [
    ["", "grid-1x2", "Overview"], ["buses", "bus-front", "Available buses"], ["routes", "signpost-split", "Routes & pickup points"],
    ["schedules", "calendar3", "Bus schedules"], ["request", "send", "Request transport"], ["my-requests", "clock-history", "My requests"],
    ["my-transport", "ticket-perforated", "My transport"], ["fees", "receipt", "My fees"], ["announcements", "megaphone", "Announcements"],
    ["profile", "person-gear", "Profile settings"],
  ],
  admin: [
    ["", "grid-1x2", "Overview"], ["requests", "inboxes", "Transport requests"], ["assignments", "person-check", "Assignments"],
    ["students", "mortarboard", "Students"], ["drivers", "person-badge", "Drivers"], ["buses", "bus-front", "Buses"],
    ["routes", "signpost-split", "Routes"], ["pickup-points", "geo-alt", "Pickup points"], ["schedules", "calendar3", "Schedules"],
    ["fees", "receipt", "Fee records"], ["announcements", "megaphone", "Announcements"], ["messages", "envelope", "Contact messages"],
    ["reports", "bar-chart", "Reports"], ["profile", "person-gear", "Profile settings"],
  ],
  driver: [
    ["", "grid-1x2", "Overview"], ["bus", "bus-front", "Assigned bus"], ["route", "signpost-split", "Assigned route"],
    ["schedule", "calendar3", "Schedule"], ["announcements", "megaphone", "Announcements"], ["profile", "person-gear", "Profile settings"],
  ],
};
const ROLE_LABEL = { student: "Student", admin: "Administrator", driver: "Driver" };

/** Bell menu. "New" means published since this person last opened it in this browser. */
function Bell({ user }) {
  const [open, setOpen] = useState(false);
  const storageKey = `uol_seen_${user.id}`;
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(storageKey)) || 0);
  const { pathname } = useLocation();
  const { data, reload } = useApi("/announcements/", { page_size: 5 });
  useEffect(() => { setOpen(false); reload(); }, [pathname, reload]);
  const items = data?.results || [];
  const fresh = items.filter((item) => item.id > seen).length;
  const toggle = () => {
    if (!open && items.length) {
      const newest = Math.max(...items.map((item) => item.id));
      localStorage.setItem(storageKey, newest);
      setSeen(newest);
    }
    setOpen(!open);
  };
  return (
    <div className="bell" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <button type="button" className="icon-btn" onClick={toggle} aria-expanded={open}
        aria-label={fresh ? `Announcements, ${fresh} new` : "Announcements"}>
        <i className="bi bi-bell" />{fresh > 0 && <span className="dot">{fresh}</span>}
      </button>
      {open && (
        <div className="bell-menu">
          <strong>Announcements</strong>
          {items.length ? items.map((item) => (
            <Link key={item.id} to={`/${user.role}/announcements`}>{item.title}<small>{item.category_label} · {date(item.created_at)}</small></Link>
          )) : <p>Nothing new.</p>}
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  const base = `/${user.role}`;
  const signOut = () => { navigate("/"); logout(); };
  return (
    <div className="dash">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Brand to={base} />
        <nav aria-label="Dashboard">
          {MENUS[user.role].map(([path, icon, label]) => (
            <NavLink key={path} to={path ? `${base}/${path}` : base} end={!path}><i className={`bi bi-${icon}`} aria-hidden="true" />{label}</NavLink>
          ))}
        </nav>
        <button type="button" className="sign-out" onClick={signOut}><i className="bi bi-box-arrow-left" aria-hidden="true" />Log out</button>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="dash-main">
        <header className="topbar">
          <button type="button" className="icon-btn d-lg-none" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}><i className="bi bi-list" /></button>
          <span className="topbar-role">{ROLE_LABEL[user.role]} dashboard</span>
          <Bell user={user} />
          <Link to={`${base}/profile`} className="who">
            <span className="avatar" aria-hidden="true">{user.first_name[0]}{user.last_name?.[0]}</span>
            <span className="who-name">{user.full_name}<small>{user.profile?.registration_number || ROLE_LABEL[user.role]}</small></span>
          </Link>
        </header>
        <main><Outlet /></main>
      </div>
    </div>
  );
}
