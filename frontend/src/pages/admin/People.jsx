import { useState } from "react";

import CrudPage from "../../components/CrudPage.jsx";
import Form from "../../components/Form.jsx";
import Modal from "../../components/Modal.jsx";
import { Badge } from "../../components/ui.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api, { readError } from "../../services/api.js";
import { date, money, month, plural } from "../../services/format.js";
import { routeLabel, useOptions, YES_NO } from "../../services/options.js";

const ACCOUNT_FIELDS = [
  { name: "first_name", label: "First name", required: true, maxLength: 150 },
  { name: "last_name", label: "Last name", maxLength: 150 },
  { name: "email", label: "Email", type: "email", required: true },
  { name: "phone", label: "Phone", type: "tel", pattern: "\\+?[0-9]{10,14}", title: "10 to 14 digits, for example 03001234567" },
];
const ACTIVE_FIELD = { name: "is_active", label: "Account can log in", type: "checkbox" };
const ACCOUNT_FILTER = { name: "is_active", label: "Account", options: YES_NO("Active", "Disabled") };
const accountStatus = { label: "Account", render: (row) => <Badge value={row.is_active ? "active" : "inactive"} label={row.is_active ? "Active" : "Disabled"} /> };

export function ManageStudents() {
  const routes = useOptions("/routes/", routeLabel);
  return (
    <CrudPage title="Students" text="Students register themselves. Correct their details or disable an account here." path="/students/" noun="Student" canCreate={false}
      nameOf={(student) => student.full_name} searchLabel="Search name, registration number or email"
      deleteWarning="Their requests, assignment and fee records are deleted too. To keep the records, disable the account instead."
      filters={[{ name: "assigned", label: "Transport", options: YES_NO("Has a bus", "No bus") }, { name: "route", label: "Route", options: routes }, ACCOUNT_FILTER]}
      columns={[
        { label: "Student", render: (row) => <><strong>{row.full_name}</strong><small className="d-block muted">{row.registration_number}</small></> },
        { label: "Contact", render: (row) => <>{row.email}<small className="d-block muted">{row.phone}</small></> },
        { label: "Department", render: (row) => <>{row.department}<small className="d-block muted">Semester {row.semester}</small></> },
        { label: "Transport", render: (row) => (row.assignment ? <>{row.assignment.bus_number}<small className="d-block muted">{row.assignment.pickup_point_name}</small></> : <span className="muted">None</span>) },
        accountStatus,
      ]}
      fields={[...ACCOUNT_FIELDS,
        { name: "registration_number", label: "Registration number", required: true, pattern: "[0-9]{8}", title: "8 digits" },
        { name: "department", label: "Department", required: true, maxLength: 100 },
        { name: "semester", label: "Semester", type: "number", required: true, min: 1, max: 12 },
        { name: "address", label: "Home address", maxLength: 255, wide: true }, ACTIVE_FIELD]} />
  );
}

export function ManageDrivers() {
  return (
    <CrudPage title="Drivers" text="Driver accounts and licences. Give a driver a bus on the Buses page." path="/drivers/" noun="Driver" nameOf={(driver) => driver.full_name}
      searchLabel="Search name, phone, email or licence" defaults={{ is_active: true, experience_years: 0 }} deleteWarning="Their bus will be left without a driver."
      filters={[{ name: "has_bus", label: "Bus", options: YES_NO("Assigned", "Not assigned") }, ACCOUNT_FILTER]}
      // On edit, an empty password means "keep the current one".
      toPayload={({ password, ...rest }) => (password ? { ...rest, password } : rest)}
      columns={[
        { label: "Driver", render: (row) => <><strong>{row.full_name}</strong><small className="d-block muted">{row.email}</small></> },
        { label: "Phone", render: (row) => row.phone || "–" },
        { label: "Licence", render: (row) => <>{row.license_number}<small className={`d-block ${new Date(row.license_expiry) < new Date() ? "text-danger" : "muted"}`}>{new Date(row.license_expiry) < new Date() ? "Expired" : "Expires"} {date(row.license_expiry)}</small></> },
        { label: "Experience", render: (row) => plural(row.experience_years, "year") },
        { label: "Bus", className: "text-nowrap", render: (row) => row.bus_number || <span className="muted">None</span> }, accountStatus,
      ]}
      fields={(values, isNew) => [...ACCOUNT_FIELDS,
        { name: "license_number", label: "Licence number", required: true, maxLength: 30 },
        { name: "license_expiry", label: "Licence expiry", type: "date", required: true },
        { name: "experience_years", label: "Years of experience", type: "number", required: true, min: 0, max: 60 },
        { name: "password", label: isNew ? "Password" : "New password", type: "password", required: isNew, minLength: 8, autoComplete: "new-password", help: isNew ? "Share this with the driver, who can change it later." : "Leave empty to keep the current password." },
        ACTIVE_FIELD]} />
  );
}

export function ManageAssignments() {
  const [version, setVersion] = useState(0);
  // `v` only makes the lists reload after a change, so seat counts and free students stay right.
  const students = useOptions("/students/", (row) => `${row.registration_number} – ${row.full_name}`, { v: version });
  const buses = useOptions("/buses/", (bus) => `${bus.bus_number} (${bus.route_code}), ${bus.seats_available} seats left`, { status: "active", v: version });
  const stops = useOptions("/pickup-points/", (stop) => (stop.area && stop.area !== stop.name ? `${stop.name}, ${stop.area}` : stop.name));
  return (
    <CrudPage title="Assignments" text="Who travels on which bus. Approving a request creates one; you can also add or move students here." path="/assignments/" noun="Assignment"
      nameOf={(row) => row.student_name} searchLabel="Search student, bus or stop" onSaved={() => setVersion((old) => old + 1)}
      filters={[{ name: "bus", label: "Bus", options: buses }]}
      toPayload={({ student, bus, pickup_point }) => ({ student, bus, pickup_point })}
      columns={[
        { label: "Student", render: (row) => <><strong>{row.student_name}</strong><small className="d-block muted">{row.registration_number}</small></> },
        { label: "Bus", className: "text-nowrap", key: "bus_number" }, { label: "Route", key: "route_name" }, { label: "Pickup point", key: "pickup_point_name" },
        { label: "Since", className: "text-nowrap", render: (row) => date(row.updated_at) },
      ]}
      fields={(values, isNew) => {
        const route = buses.find((bus) => String(bus.value) === String(values.bus))?.item.route;
        return [
          { name: "student", label: "Student", type: "select", required: true, wide: true, disabled: !isNew, options: students.filter((row) => !isNew || !row.item.assignment) },
          { name: "bus", label: "Bus", type: "select", required: true, wide: true, options: buses.filter((bus) => bus.item.route) },
          { name: "pickup_point", label: "Pickup point", type: "select", required: true, wide: true, disabled: !route, placeholder: route ? "Choose a stop" : "Choose a bus first", options: stops.filter((stop) => stop.item.route === route) },
        ];
      }} />
  );
}

export function ManageFees() {
  const [open, setOpen] = useState(false);
  const students = useOptions("/students/", (row) => `${row.registration_number} – ${row.full_name}`);
  const { notify } = useFeedback();
  const toggle = async (fee, refresh) => {
    try {
      const { data } = await api.post(`/fees/${fee.id}/toggle-paid/`);
      notify(data.is_paid ? "Marked as paid" : "Marked as unpaid");
    } catch (error) { notify(readError(error).message, "error"); }
    refresh();
  };
  const toDate = (values) => ({ ...values, month: `${values.month}-01` });
  const thisMonth = new Date().toLocaleDateString("en-CA").slice(0, 7);
  return (
    <CrudPage title="Fee records" text="Record what each student owes and has paid. No payments are taken online." path="/fees/" noun="Fee" nameOf={(fee) => `${fee.student_name}, ${month(fee.month)}`}
      searchLabel="Search student" defaults={{ month: thisMonth }} filters={[{ name: "is_paid", label: "Status", options: YES_NO("Paid", "Unpaid") }]}
      toForm={(fee) => ({ ...fee, month: fee.month.slice(0, 7) })} toPayload={toDate}
      headerActions={(refresh) => (
        <>
          <button type="button" className="btn btn-outline-primary" onClick={() => setOpen(true)}>Create monthly fees</button>
          {open && (
            <Modal title="Create monthly fees" onClose={() => setOpen(false)} small>
              <p>Adds a fee for every student with a bus, using the fare of their stop. Students already billed for the month are skipped.</p>
              <Form initial={{ month: thisMonth }} submitLabel="Create fees" onCancel={() => setOpen(false)}
                fields={[{ name: "month", label: "Month", type: "month", required: true, wide: true, pattern: "[0-9]{4}-[0-9]{2}", placeholder: "2027-01" }]}
                onSubmit={async (values) => {
                  const { data } = await api.post("/fees/generate/", toDate(values));
                  notify(data.created ? `${plural(data.created, "fee record")} created` : "Everyone is already billed for that month");
                  setOpen(false);
                  refresh();
                }} />
            </Modal>
          )}
        </>
      )}
      rowActions={(fee, refresh) => <button type="button" className="btn btn-light btn-sm me-1" onClick={() => toggle(fee, refresh)}>{fee.is_paid ? "Mark unpaid" : "Mark paid"}</button>}
      columns={[
        { label: "Student", render: (fee) => <><strong>{fee.student_name}</strong><small className="d-block muted">{fee.registration_number}</small></> },
        { label: "Month", className: "text-nowrap", render: (fee) => month(fee.month) }, { label: "Amount", className: "text-nowrap", render: (fee) => money(fee.amount) },
        { label: "Status", render: (fee) => <Badge value={fee.is_paid ? "paid" : "unpaid"} /> }, { label: "Paid on", className: "text-nowrap", render: (fee) => date(fee.paid_on) },
      ]}
      fields={[
        { name: "student", label: "Student", type: "select", required: true, wide: true, options: students },
        { name: "month", label: "Month", type: "month", required: true, pattern: "[0-9]{4}-[0-9]{2}", placeholder: "2027-01" },
        { name: "amount", label: "Amount (Rs.)", type: "number", required: true, min: 0, step: "0.01" },
        { name: "paid_on", label: "Paid on", type: "date", nullable: true },
      ]} />
  );
}
