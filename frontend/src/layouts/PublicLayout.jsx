import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";

export const Brand = ({ to = "/" }) => (
  <Link className="brand" to={to}><img src="/bus.svg" alt="" width="34" height="34" /><span>UOL Transport<small>University of Lahore</small></span></Link>
);

export default function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="public">
      <header className="public-nav">
        <div className="container">
          <Brand />
          <button type="button" className="icon-btn d-lg-none" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <i className={`bi bi-${open ? "x-lg" : "list"}`} />
          </button>
          <nav className={open ? "open" : ""} aria-label="Main">
            <NavLink to="/" end>Home</NavLink><NavLink to="/about">About</NavLink><NavLink to="/contact">Contact</NavLink>
            {user ? <Link className="btn btn-primary" to={`/${user.role}`}>My dashboard</Link> : (
              <><Link className="btn btn-outline-primary" to="/login">Log in</Link><Link className="btn btn-primary" to="/register">Register</Link></>
            )}
          </nav>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="public-foot">
        <div className="container">
          <div><strong>Smart University Transportation System</strong><p>Final Year Project, Department of Technology, The University of Lahore.</p></div>
          <nav aria-label="Footer"><Link to="/about">About</Link><Link to="/contact">Contact</Link><Link to="/register">Student registration</Link></nav>
        </div>
      </footer>
    </div>
  );
}
