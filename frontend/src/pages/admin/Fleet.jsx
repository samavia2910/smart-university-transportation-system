import CrudPage from "../../components/CrudPage.jsx";
import { Badge } from "../../components/ui.jsx";
import { money, plural, time } from "../../services/format.js";
import { BUS_STATUS, DAYS, DIRECTIONS, routeLabel, useOptions, YES_NO } from "../../services/options.js";
import useApi from "../../services/useApi.js";

export function ManageBuses() {
  const routes = useOptions("/routes/", routeLabel);
  const drivers = useApi("/drivers/", { page_size: 500 });
  return (
    <CrudPage title="Buses" text="The fleet, and the route and driver for each bus." path="/buses/" noun="Bus" nameOf={(bus) => bus.bus_number}
      searchLabel="Search bus, plate, route or driver" defaults={{ status: "active", capacity: 50 }} onSaved={drivers.reload}
      deleteWarning="Its schedules are deleted too."
      filters={[{ name: "status", label: "Status", options: BUS_STATUS }, { name: "route", label: "Route", options: routes }]}
      columns={[
        { label: "Bus", className: "text-nowrap", render: (bus) => <><strong>{bus.bus_number}</strong><small className="d-block muted">{bus.registration_plate}</small></> },
        { label: "Route", render: (bus) => (bus.route ? `${bus.route_code} – ${bus.route_name}` : "–") },
        { label: "Driver", render: (bus) => bus.driver_name || "–" },
        { label: "Seats taken", render: (bus) => `${bus.seats_taken} of ${bus.capacity}` },
        { label: "Status", render: (bus) => <Badge value={bus.status} label={bus.status_label} /> },
      ]}
      fields={(values) => [
        { name: "bus_number", label: "Bus number", required: true, maxLength: 20 },
        { name: "registration_plate", label: "Number plate", required: true, maxLength: 20 },
        { name: "model", label: "Model", maxLength: 80 },
        { name: "capacity", label: "Seats", type: "number", required: true, min: 1, max: 100 },
        { name: "route", label: "Route", type: "select", nullable: true, options: routes, placeholder: "No route" },
        // A driver can have one bus, so offer only free drivers and this bus's own.
        { name: "driver", label: "Driver", type: "select", nullable: true, placeholder: "No driver",
          options: (drivers.data?.results || []).filter((driver) => !driver.bus_number || driver.bus_number === values.bus_number || driver.id === values.driver)
            .map((driver) => ({ value: driver.id, label: driver.full_name })) },
        { name: "status", label: "Status", type: "select", required: true, options: BUS_STATUS },
      ]} />
  );
}

export function ManageRoutes() {
  return (
    <CrudPage title="Routes" text="Each route is a line of pickup points that ends at campus." path="/routes/" noun="Route" nameOf={routeLabel}
      searchLabel="Search route, stop or area" defaults={{ is_active: true }} deleteWarning="Its pickup points and route announcements are deleted too."
      filters={[{ name: "is_active", label: "Status", options: YES_NO("Active", "Inactive") }]}
      columns={[
        { label: "Code", render: (route) => <span className="route-chip">{route.code}</span> },
        { label: "Route", render: (route) => <strong>{route.name}</strong> },
        { label: "Pickup points", render: (route) => plural(route.pickup_points.length, "stop") },
        { label: "Buses", render: (route) => route.buses.map((bus) => bus.bus_number).join(", ") || "–" },
        { label: "Status", render: (route) => <Badge value={route.is_active ? "active" : "inactive"} /> },
      ]}
      fields={[
        { name: "code", label: "Route code", required: true, maxLength: 10, placeholder: "R16" },
        { name: "name", label: "Route name", required: true, maxLength: 120 },
        { name: "description", label: "Description", type: "textarea" },
        { name: "is_active", label: "Running, and visible to students", type: "checkbox" },
      ]} />
  );
}

export function ManagePickupPoints() {
  const routes = useOptions("/routes/", routeLabel);
  return (
    <CrudPage title="Pickup points" text="Stops, fares and map locations. Stops are ordered by their time after the first stop." path="/pickup-points/" noun="Pickup point"
      nameOf={(stop) => stop.name} searchLabel="Search stop, area or route" defaults={{ minutes_from_start: 0, fare: 0 }}
      filters={[{ name: "route", label: "Route", options: routes }]}
      columns={[
        { label: "Stop", render: (stop) => <><strong>{stop.name}</strong><small className="d-block muted">{stop.area}</small></> },
        { label: "Route", render: (stop) => `${stop.route_code} – ${stop.route_name}` },
        { label: "Fare", className: "text-nowrap", render: (stop) => money(stop.fare) },
        { label: "From first stop", render: (stop) => `${stop.minutes_from_start} min` },
        { label: "Map", render: (stop) => (stop.latitude ? <span><i className="bi bi-geo-alt-fill text-primary me-1" aria-hidden="true" />Set</span> : <span className="muted">Not set</span>) },
      ]}
      fields={[
        { name: "route", label: "Route", type: "select", required: true, options: routes },
        { name: "name", label: "Stop name", required: true, maxLength: 150 },
        { name: "area", label: "Area", maxLength: 120 },
        { name: "fare", label: "Fare (Rs.)", type: "number", required: true, min: 0, step: "0.01" },
        { name: "minutes_from_start", label: "Minutes after first stop", type: "number", required: true, min: 0, max: 600 },
        { name: "latitude", label: "Latitude", type: "number", nullable: true, step: "0.000001", min: -90, max: 90, placeholder: "31.391700" },
        { name: "longitude", label: "Longitude", type: "number", nullable: true, step: "0.000001", min: -180, max: 180, placeholder: "74.240900" },
      ]} />
  );
}

export function ManageSchedules() {
  const routes = useOptions("/routes/", routeLabel);
  const buses = useOptions("/buses/", (bus) => `${bus.bus_number} (${bus.route_code || "no route"})`);
  return (
    <CrudPage title="Schedules" text="Trips for each bus. Times at each stop are worked out from the route." path="/schedules/" noun="Schedule"
      nameOf={(trip) => `${trip.bus_number} at ${time(trip.departure_time)}`} searchLabel="Search bus or route"
      defaults={{ direction: "to_campus", days: "weekdays", is_active: true }}
      toForm={(trip) => ({ ...trip, departure_time: trip.departure_time.slice(0, 5), arrival_time: trip.arrival_time.slice(0, 5) })}
      filters={[{ name: "bus__route", label: "Route", options: routes }, { name: "direction", label: "Direction", options: DIRECTIONS }, { name: "days", label: "Days", options: DAYS }]}
      columns={[
        { label: "Bus", className: "text-nowrap", render: (trip) => <strong>{trip.bus_number}</strong> },
        { label: "Route", render: (trip) => `${trip.route_code} – ${trip.route_name}` },
        { label: "Direction", className: "text-nowrap", key: "direction_label" }, { label: "Days", className: "text-nowrap", key: "days_label" },
        { label: "Departs", className: "text-nowrap", render: (trip) => time(trip.departure_time) }, { label: "Arrives", className: "text-nowrap", render: (trip) => time(trip.arrival_time) },
        { label: "Status", render: (trip) => <Badge value={trip.is_active ? "active" : "inactive"} /> },
      ]}
      fields={[
        { name: "bus", label: "Bus", type: "select", required: true, options: buses.filter((bus) => bus.item.route) },
        { name: "direction", label: "Direction", type: "select", required: true, options: DIRECTIONS },
        { name: "days", label: "Days", type: "select", required: true, options: DAYS },
        { name: "departure_time", label: "Departs", type: "time", required: true },
        { name: "arrival_time", label: "Arrives", type: "time", required: true },
        { name: "is_active", label: "Running, and visible to students", type: "checkbox" },
      ]} />
  );
}
