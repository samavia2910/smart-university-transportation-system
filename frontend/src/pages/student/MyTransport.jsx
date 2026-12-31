import { Link } from "react-router-dom";

import RouteMap from "../../components/RouteMap.jsx";
import { Empty, Load, PageHeader, Panel, ScheduleTable, StopLine, timesOf } from "../../components/ui.jsx";
import { date } from "../../services/format.js";
import useApi from "../../services/useApi.js";
import { Ticket } from "./Overview.jsx";

export default function MyTransport() {
  const state = useApi("/dashboard/student/");
  return (
    <>
      <PageHeader title="My transport" text="The bus, route and pickup point assigned to you." />
      <Load state={state}>
        {({ assignment }) => (assignment ? (
          <>
            <Ticket assignment={assignment} />
            <div className="dash-grid">
              <Panel title="Route map"><RouteMap stops={assignment.route.pickup_points} highlight={assignment.pickup_point} /></Panel>
              <Panel title="Bus and driver">
                <dl className="facts">
                  <div><dt>Bus</dt><dd>{assignment.bus.bus_number}{assignment.bus.model && `, ${assignment.bus.model}`}</dd></div>
                  <div><dt>Number plate</dt><dd>{assignment.bus.registration_plate}</dd></div>
                  <div><dt>Driver</dt><dd>{assignment.bus.driver_name || "To be announced"}</dd></div>
                  {assignment.driver_phone && <div><dt>Driver phone</dt><dd><a href={`tel:${assignment.driver_phone}`}>{assignment.driver_phone}</a></dd></div>}
                  <div><dt>Assigned on</dt><dd>{date(assignment.assigned_on)}</dd></div>
                </dl>
              </Panel>
              <Panel title="Stops and morning times"><StopLine stops={assignment.route.pickup_points} highlight={assignment.pickup_point}
                times={timesOf(assignment.schedules.find((trip) => trip.direction === "to_campus"))} /></Panel>
              <Panel title="Schedule" flush><ScheduleTable schedules={assignment.schedules} /></Panel>
            </div>
          </>
        ) : (
          <Panel><Empty icon="ticket-perforated" title="You have no bus assigned yet">
            <p>Send a request and the transport office will assign you a seat.</p>
            <Link className="btn btn-primary" to="/student/request">Request transport</Link>
          </Empty></Panel>
        ))}
      </Load>
    </>
  );
}
