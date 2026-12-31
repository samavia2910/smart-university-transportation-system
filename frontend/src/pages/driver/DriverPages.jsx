import { Navigate, Route, Routes } from "react-router-dom";

import RouteMap from "../../components/RouteMap.jsx";
import { Badge, Empty, Load, NoticeList, PageHeader, Panel, ScheduleTable, Stat, StopLine, timesOf } from "../../components/ui.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { time } from "../../services/format.js";
import useApi from "../../services/useApi.js";
import Announcements from "../shared/Announcements.jsx";
import Profile from "../shared/Profile.jsx";

const NoBus = () => <Panel><Empty icon="bus-front" title="No bus assigned yet"><p>The transport office has not assigned you a bus. Contact them if you expected one.</p></Empty></Panel>;
const NoRoute = () => <Panel><Empty icon="signpost" title="Your bus has no route yet" /></Panel>;

/** Loads the driver's assignment and shows the page, or a clear message when there is none. */
function DriverPage({ title, text, children }) {
  const state = useApi("/dashboard/driver/");
  return <><PageHeader title={title} text={text} /><Load state={state}>{(data) => (data.bus ? children(data) : <NoBus />)}</Load></>;
}

const BusFacts = ({ bus }) => (
  <dl className="facts">
    <div><dt>Bus number</dt><dd>{bus.bus_number}</dd></div><div><dt>Number plate</dt><dd>{bus.registration_plate}</dd></div>
    <div><dt>Model</dt><dd>{bus.model || "–"}</dd></div><div><dt>Capacity</dt><dd>{bus.capacity} seats</dd></div>
    <div><dt>Students assigned</dt><dd>{bus.seats_taken}</dd></div><div><dt>Status</dt><dd><Badge value={bus.status} label={bus.status_label} /></dd></div>
  </dl>
);

function Overview() {
  const { user } = useAuth();
  return (
    <DriverPage title={`Welcome, ${user.first_name}`} text="Your bus, route and trips.">
      {({ bus, route, schedules, announcements }) => (
        <>
          <div className="stats">
            <Stat icon="bus-front" label="Your bus" value={bus.bus_number} note={bus.status_label} to="/driver/bus" />
            <Stat icon="signpost-split" label="Your route" value={route?.code || "–"} note={route?.name} to="/driver/route" />
            <Stat icon="people" label="Students assigned" value={bus.seats_taken} note={`of ${bus.capacity} seats`} />
            <Stat icon="alarm" label="First departure" value={time(schedules[0]?.departure_time)} to="/driver/schedule" />
          </div>
          <div className="dash-grid">
            <Panel title="Your trips" flush><ScheduleTable schedules={schedules} /></Panel>
            <Panel title="Announcements"><NoticeList items={announcements} /></Panel>
          </div>
        </>
      )}
    </DriverPage>
  );
}

const AssignedBus = () => <DriverPage title="Assigned bus" text="Details of the bus you drive.">{({ bus }) => <Panel title={bus.bus_number}><BusFacts bus={bus} /></Panel>}</DriverPage>;

const AssignedRoute = () => (
  <DriverPage title="Assigned route" text="Your stops in order, with how many students board at each.">
    {({ route, schedules, students_per_stop: counts }) => (route ? (
      <div className="dash-grid">
        <Panel title={`${route.code} – ${route.name}`}><RouteMap stops={route.pickup_points} /></Panel>
        <Panel title="Pickup points" action={<span className="muted">Morning run</span>}>
          <StopLine stops={route.pickup_points} counts={counts} times={timesOf(schedules.find((trip) => trip.direction === "to_campus"))} />
        </Panel>
      </div>
    ) : <NoRoute />)}
  </DriverPage>
);

const Schedule = () => (
  <DriverPage title="Schedule" text="Every trip for your bus. Return times at each stop are estimates based on the morning run.">
    {({ schedules }) => (
      <>
        <Panel flush><ScheduleTable schedules={schedules} /></Panel>
        <div className="trip-grid">
          {schedules.map((trip) => (
            <Panel key={trip.id} title={`${trip.direction_label}, ${time(trip.departure_time)}`} action={<span className="muted">{trip.days_label}</span>}>
              <details><summary>Time at each stop</summary>
                <ul className="stop-times">{trip.stops.map((stop) => <li key={stop.id}><span>{stop.name}</span><strong>{time(stop.time)}</strong></li>)}</ul>
              </details>
            </Panel>
          ))}
        </div>
      </>
    )}
  </DriverPage>
);

export default function DriverPages() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="bus" element={<AssignedBus />} />
      <Route path="route" element={<AssignedRoute />} />
      <Route path="schedule" element={<Schedule />} />
      <Route path="announcements" element={<Announcements />} />
      <Route path="profile" element={<Profile />} />
      <Route path="*" element={<Navigate to="/driver" replace />} />
    </Routes>
  );
}
