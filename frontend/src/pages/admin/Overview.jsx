import { Link } from "react-router-dom";

import { Empty, Load, NoticeList, PageHeader, Panel, Stat } from "../../components/ui.jsx";
import { date } from "../../services/format.js";
import useApi from "../../services/useApi.js";
import SeatUse from "./SeatUse.jsx";

export default function Overview() {
  const state = useApi("/dashboard/admin/");
  return (
    <>
      <PageHeader title="Transport overview" text="What needs attention today, and how the fleet is being used.">
        <Link className="btn btn-primary" to="/admin/requests">Review requests</Link>
      </PageHeader>
      <Load state={state}>
        {(data) => (
          <>
            <div className="stats">
              <Stat icon="inboxes" label="Pending requests" value={data.requests.pending} to="/admin/requests" />
              <Stat icon="mortarboard" label="Registered students" value={data.students} note={`${data.assigned_students} with a bus`} to="/admin/students" />
              <Stat icon="bus-front" label="Buses" value={data.buses} note={`${data.active_buses} in service`} to="/admin/buses" />
              <Stat icon="signpost-split" label="Routes" value={data.routes} note={`${data.pickup_points} pickup points`} to="/admin/routes" />
              <Stat icon="person-badge" label="Drivers" value={data.drivers} to="/admin/drivers" />
            </div>
            <div className="dash-grid">
              <Panel title="Oldest pending requests" action={<Link to="/admin/requests">View all</Link>} flush>
                {data.pending_requests.length ? (
                  <div className="table-responsive"><table className="table">
                    <thead><tr><th>Student</th><th>Route</th><th>Pickup point</th><th>Sent</th></tr></thead>
                    <tbody>{data.pending_requests.map((item) => (
                      <tr key={item.id}><td><strong>{item.student_name}</strong><small className="d-block muted">{item.registration_number}</small></td>
                        <td>{item.route_name}</td><td>{item.pickup_point_name}</td><td className="text-nowrap">{date(item.created_at)}</td></tr>
                    ))}</tbody>
                  </table></div>
                ) : <Empty icon="check2-circle" title="No requests waiting" />}
              </Panel>
              <Panel title="Announcements" action={<Link to="/admin/announcements">Manage</Link>}><NoticeList items={data.announcements.slice(0, 3)} /></Panel>
            </div>
            <Panel title="Seats assigned by route" action={<Link to="/admin/reports">Full reports</Link>}><SeatUse routes={data.route_stats} /></Panel>
          </>
        )}
      </Load>
    </>
  );
}
