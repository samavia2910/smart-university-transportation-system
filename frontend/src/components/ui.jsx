import { Link } from "react-router-dom";

import { date, time } from "../services/format.js";

const TONES = {
  active: "good", approved: "good", paid: "good", published: "good",
  pending: "warn", maintenance: "warn", schedule: "info", delay: "warn", unpaid: "warn",
  rejected: "bad", urgent: "bad", inactive: "muted", cancelled: "muted", draft: "muted", general: "info",
};
const ICONS = { good: "check-circle", warn: "clock", bad: "x-circle", muted: "dash-circle", info: "info-circle" };

export function Badge({ value, label }) {
  const tone = TONES[value] || "info";
  return (
    <span className={`status ${tone}`}>
      <i className={`bi bi-${ICONS[tone]}`} aria-hidden="true" />{label || value[0].toUpperCase() + value.slice(1)}
    </span>
  );
}

export const PageHeader = ({ title, text, children }) => (
  <div className="page-head">
    <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
    {children && <div className="page-actions">{children}</div>}
  </div>
);

export const Stat = ({ icon, label, value, note, to }) => {
  const body = (
    <>
      <span className="stat-icon"><i className={`bi bi-${icon}`} aria-hidden="true" /></span>
      <span><span className="stat-label">{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</span>
    </>
  );
  return to ? <Link className="stat" to={to}>{body}</Link> : <div className="stat">{body}</div>;
};

export const Panel = ({ title, action, children, flush }) => (
  <section className="panel">
    {title && <header><h2>{title}</h2>{action}</header>}
    <div className={flush ? "" : "panel-body"}>{children}</div>
  </section>
);

export const Empty = ({ icon = "inbox", title, children }) => (
  <div className="empty"><i className={`bi bi-${icon}`} aria-hidden="true" /><h3>{title}</h3>{children}</div>
);

export const Loading = () => (
  <div className="empty" role="status"><span className="spinner-border text-primary" /><p className="mt-3">Loading…</p></div>
);

/** Shows loading and error states, then the content once data has arrived. */
export function Load({ state, children }) {
  if (state.error) {
    return (
      <Empty icon="wifi-off" title="This could not be loaded">
        <p>{state.error}</p>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={state.reload}>Try again</button>
      </Empty>
    );
  }
  return state.data ? children(state.data) : <Loading />;
}

/** The stops of a route in travel order, drawn as a line. */
export function StopLine({ stops, highlight, times, counts }) {
  if (!stops.length) return <Empty icon="geo" title="No pickup points on this route yet" />;
  return (
    <ol className="stop-line">
      {stops.map((stop) => (
        <li key={stop.id} className={stop.id === highlight ? "mine" : ""}>
          <div>
            <strong>{stop.name}</strong>
            <small>{stop.area}{stop.id === highlight && " · your stop"}</small>
          </div>
          {times?.[stop.id] && <span className="stop-time">{time(times[stop.id])}</span>}
          {counts && <span className="stop-count">{counts[stop.id] || 0} boarding</span>}
        </li>
      ))}
      <li className="campus"><div><strong>UOL Campus</strong><small>Defence Road, Lahore</small></div></li>
    </ol>
  );
}

export const timesOf = (schedule) => Object.fromEntries((schedule?.stops || []).map((stop) => [stop.id, stop.time]));

export function ScheduleTable({ schedules, showRoute }) {
  if (!schedules.length) return <Empty icon="calendar-x" title="No trips scheduled" />;
  return (
    <div className="table-responsive">
      <table className="table trips">
        <thead><tr>{showRoute && <th>Route</th>}<th>Bus</th><th>Direction</th><th>Days</th><th>Departs</th><th>Arrives</th></tr></thead>
        <tbody>
          {schedules.map((trip) => (
            <tr key={trip.id}>
              {showRoute && <td><strong>{trip.route_code}</strong> {trip.route_name}</td>}
              <td>{trip.bus_number}</td>
              <td><i className={`bi bi-${trip.direction === "to_campus" ? "sunrise" : "sunset"} me-2 text-primary`} aria-hidden="true" />{trip.direction_label}</td>
              <td>{trip.days_label}</td><td>{time(trip.departure_time)}</td><td>{time(trip.arrival_time)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function NoticeList({ items }) {
  if (!items.length) return <Empty icon="megaphone" title="No announcements right now" />;
  return (
    <ul className="notices">
      {items.map((item) => (
        <li key={item.id}>
          <div className="notice-meta">
            <Badge value={item.category} label={item.category_label} />
            <time dateTime={item.created_at}>{date(item.created_at)}</time>
            {item.route_name && <span>{item.route_name}</span>}
          </div>
          <h3>{item.title}</h3>
          <p>{item.body}</p>
        </li>
      ))}
    </ul>
  );
}
