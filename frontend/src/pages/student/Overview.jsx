import { Link } from "react-router-dom";

import { Badge, Empty, Load, NoticeList, PageHeader, Panel, Stat, timesOf } from "../../components/ui.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { date, money, time } from "../../services/format.js";
import useApi from "../../services/useApi.js";

export function Ticket({ assignment }) {
  const morning = assignment.schedules.find((trip) => trip.direction === "to_campus");
  return (
    <div className="ticket">
      <div className="ticket-main">
        <span>Your bus</span><strong>{assignment.bus.bus_number}</strong>
        <p>{assignment.route.code} · {assignment.route.name}</p>
      </div>
      <dl>
        <div><dt>Pickup point</dt><dd>{assignment.pickup_point_name}</dd></div>
        <div><dt>Morning pickup</dt><dd>{time(timesOf(morning)[assignment.pickup_point])}</dd></div>
        <div><dt>Driver</dt><dd>{assignment.bus.driver_name || "To be announced"}</dd></div>
      </dl>
    </div>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const state = useApi("/dashboard/student/");
  return (
    <>
      <PageHeader title={`Welcome, ${user.first_name}`} text="Your transport at a glance.">
        <Link className="btn btn-primary" to="/student/request"><i className="bi bi-send me-2" aria-hidden="true" />Request transport</Link>
      </PageHeader>
      <Load state={state}>
        {(data) => (
          <>
            {data.assignment ? <Ticket assignment={data.assignment} /> : (
              <Panel><Empty icon="ticket-perforated" title="You have no bus assigned yet">
                <p>{data.requests.pending ? "Your request is with the transport office." : "Choose your route and pickup point to request a seat."}</p>
                {!data.requests.pending && <Link className="btn btn-primary" to="/student/request">Request transport</Link>}
              </Empty></Panel>
            )}
            <div className="stats">
              <Stat icon="bus-front" label="Buses in service" value={data.available_buses} to="/student/buses" />
              <Stat icon="signpost-split" label="Active routes" value={data.active_routes} to="/student/routes" />
              <Stat icon="hourglass-split" label="Pending requests" value={data.requests.pending} to="/student/my-requests" />
              <Stat icon="receipt" label="Unpaid fees" value={money(data.unpaid_fees)} to="/student/fees" />
            </div>
            <div className="dash-grid">
              <Panel title="Announcements" action={<Link to="/student/announcements">View all</Link>}><NoticeList items={data.announcements} /></Panel>
              <Panel title="Latest request" action={<Link to="/student/my-requests">View all</Link>}>
                {data.latest_request ? (
                  <>
                    <Badge value={data.latest_request.status} />
                    <dl className="facts mt-3">
                      <div><dt>Route</dt><dd>{data.latest_request.route_name}</dd></div>
                      <div><dt>Pickup point</dt><dd>{data.latest_request.pickup_point_name}</dd></div>
                      <div><dt>Sent</dt><dd>{date(data.latest_request.created_at)}</dd></div>
                      {data.latest_request.admin_remarks && <div><dt>Office remarks</dt><dd>{data.latest_request.admin_remarks}</dd></div>}
                    </dl>
                  </>
                ) : <Empty title="No requests yet" />}
              </Panel>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
