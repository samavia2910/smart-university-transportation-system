import { useState } from "react";
import { Link } from "react-router-dom";

import DataTable from "../../components/DataTable.jsx";
import { Badge, PageHeader } from "../../components/ui.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api, { readError } from "../../services/api.js";
import { date, money, month, time } from "../../services/format.js";
import { DAYS, DIRECTIONS, REQUEST_STATUS, routeLabel, useOptions, YES_NO } from "../../services/options.js";

export function Buses() {
  const routes = useOptions("/routes/", routeLabel);
  return (
    <>
      <PageHeader title="Available buses" text="Buses in service now, with the seats left on each." />
      <DataTable path="/buses/" searchLabel="Search bus, route or driver" filters={[{ name: "route", label: "Route", options: routes }]}
        columns={[
          { label: "Bus", className: "text-nowrap", render: (bus) => <strong>{bus.bus_number}</strong> },
          { label: "Route", render: (bus) => (bus.route ? `${bus.route_code} – ${bus.route_name}` : "Not on a route") },
          { label: "Driver", render: (bus) => bus.driver_name || "–" },
          { label: "Capacity", key: "capacity" },
          { label: "Seats left", render: (bus) => (bus.seats_available ? <strong>{bus.seats_available}</strong> : <span className="text-danger">Full</span>) },
        ]} />
    </>
  );
}

export function Schedules() {
  const routes = useOptions("/routes/", routeLabel);
  return (
    <>
      <PageHeader title="Bus schedules" text="Departure times for every route. Open a route to see the time at each stop." />
      <DataTable path="/schedules/" searchLabel="Search route or bus"
        filters={[{ name: "bus__route", label: "Route", options: routes }, { name: "direction", label: "Direction", options: DIRECTIONS }, { name: "days", label: "Days", options: DAYS }]}
        columns={[
          { label: "Route", render: (trip) => <Link to={`/student/routes?route=${trip.route}`}>{trip.route_code} – {trip.route_name}</Link> },
          { label: "Bus", className: "text-nowrap", key: "bus_number" }, { label: "Direction", className: "text-nowrap", key: "direction_label" }, { label: "Days", className: "text-nowrap", key: "days_label" },
          { label: "Departs", className: "text-nowrap", render: (trip) => time(trip.departure_time) }, { label: "Arrives", className: "text-nowrap", render: (trip) => time(trip.arrival_time) },
        ]} />
    </>
  );
}

export function MyRequests() {
  const [version, setVersion] = useState(0);
  const { notify, confirm } = useFeedback();
  const cancel = async (item) => {
    if (!await confirm({ title: "Cancel this request?", message: `Your request for ${item.pickup_point_name} will be withdrawn.`, action: "Cancel request" })) return;
    try {
      await api.post(`/requests/${item.id}/cancel/`);
      notify("Request cancelled");
    } catch (error) { notify(readError(error).message, "error"); }
    setVersion(version + 1);
  };
  return (
    <>
      <PageHeader title="My transport requests" text="Every request you have sent, and what the transport office decided.">
        <Link className="btn btn-primary" to="/student/request">New request</Link>
      </PageHeader>
      <DataTable path="/requests/" version={version} searchLabel="Search route or stop" empty="You have not sent a request yet"
        filters={[{ name: "status", label: "Status", options: REQUEST_STATUS }]}
        columns={[
          { label: "Sent", className: "text-nowrap", render: (item) => date(item.created_at) }, { label: "Route", key: "route_name" }, { label: "Pickup point", key: "pickup_point_name" },
          { label: "Status", render: (item) => <Badge value={item.status} /> }, { label: "Office remarks", render: (item) => item.admin_remarks || "–" },
        ]}
        actions={(item) => item.status === "pending" && <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => cancel(item)}>Cancel</button>} />
    </>
  );
}

export function Fees() {
  return (
    <>
      <PageHeader title="My fees" text="Fee records kept by the transport office. Pay at the office; this site does not take payments." />
      <DataTable path="/fees/" searchLabel="Search" empty="No fee records yet" filters={[{ name: "is_paid", label: "Status", options: YES_NO("Paid", "Unpaid") }]}
        columns={[
          { label: "Month", className: "text-nowrap", render: (fee) => <strong>{month(fee.month)}</strong> }, { label: "Amount", className: "text-nowrap", render: (fee) => money(fee.amount) },
          { label: "Status", render: (fee) => <Badge value={fee.is_paid ? "paid" : "unpaid"} /> }, { label: "Paid on", className: "text-nowrap", render: (fee) => date(fee.paid_on) },
        ]} />
    </>
  );
}
