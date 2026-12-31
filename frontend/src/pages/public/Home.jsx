import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Load, NoticeList } from "../../components/ui.jsx";
import { areas, money, plural } from "../../services/format.js";
import useApi from "../../services/useApi.js";

function StopFinder({ routes }) {
  const [text, setText] = useState("");
  const query = text.trim().toLowerCase();
  const matches = useMemo(() => (query.length < 2 ? [] : routes.flatMap((route) => route.stops
    .filter((stop) => `${stop.name} ${stop.area}`.toLowerCase().includes(query)).map((stop) => ({ ...stop, route })))), [query, routes]);
  return (
    <div className="finder">
      <label htmlFor="finder">Where do you get on?</label>
      <div className="search-box large">
        <i className="bi bi-search" aria-hidden="true" />
        <input id="finder" type="search" className="form-control" placeholder="Try Johar Town, Thokar or Shahdara" value={text}
          onChange={(event) => setText(event.target.value)} autoComplete="off" />
      </div>
      <div aria-live="polite">
        {query.length < 2 ? <p className="finder-hint">Search by stop or area to see which route serves it.</p>
          : matches.length === 0 ? <p className="finder-hint">No stop matches “{text}”. Try a nearby area.</p> : (
            <>
              <ul className="finder-results">
                {matches.slice(0, 5).map((stop) => (
                  <li key={`${stop.route.code}${stop.name}`}>
                    <span className="route-chip">{stop.route.code}</span>
                    <span><strong>{stop.name}</strong><small>{stop.area}</small></span>
                    <span className="fare">{money(stop.fare)}</span>
                  </li>
                ))}
              </ul>
              {matches.length > 5 && <p className="finder-hint">{matches.length - 5} more match. Add a few letters to narrow it down.</p>}
            </>
          )}
      </div>
    </div>
  );
}

export default function Home() {
  const state = useApi("/public/overview/");
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-text">
            <h1>Find your bus to UOL</h1>
            <p>See which route passes your area and what it costs. Register once to request a seat and follow your request online.</p>
            <div className="d-flex flex-wrap gap-2">
              <Link className="btn btn-light btn-lg" to="/register">Register as a student</Link>
              <Link className="btn btn-outline-light btn-lg" to="/login">Log in</Link>
            </div>
          </div>
          <Load state={state}>{(data) => <StopFinder routes={data.routes} />}</Load>
        </div>
      </section>
      {state.data && (
        <>
          <section className="container section">
            <div className="section-head">
              <h2>Routes to campus</h2>
              <p>{plural(state.data.routes.length, "route")}, {plural(state.data.pickup_points, "pickup point")} and {plural(state.data.active_buses, "bus", "buses")} in service.</p>
            </div>
            <div className="route-grid">
              {state.data.routes.map((route) => {
                const list = areas(route.stops);
                return (
                  <article key={route.code} className="route-card">
                    <span className="route-chip">{route.code}</span>
                    <h3>{route.name}</h3>
                    <p>{list.slice(0, 4).join(", ")}{list.length > 4 && ` and ${plural(list.length - 4, "more area")}`}</p>
                    <small>{plural(route.stops.length, "stop")}{route.stops.length > 0 && `, from ${money(Math.min(...route.stops.map((stop) => Number(stop.fare))))}`}</small>
                  </article>
                );
              })}
            </div>
          </section>
          <section className="band">
            <div className="container section two-col">
              <div>
                <h2>Getting a seat</h2>
                <ol className="steps">
                  <li><strong>Register</strong>Use your 8-digit registration number and email.</li>
                  <li><strong>Choose your stop</strong>Pick a route and pickup point, then send the request.</li>
                  <li><strong>Get your bus</strong>Once the transport office approves it, your bus, driver and timings appear on your dashboard.</li>
                </ol>
              </div>
              <div><h2>Latest notices</h2><NoticeList items={state.data.announcements} /></div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
