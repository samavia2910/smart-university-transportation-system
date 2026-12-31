import { useState } from "react";

import DataTable from "../../components/DataTable.jsx";
import Form from "../../components/Form.jsx";
import Modal from "../../components/Modal.jsx";
import { Badge, Load, PageHeader } from "../../components/ui.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api from "../../services/api.js";
import { date } from "../../services/format.js";
import { REQUEST_STATUS, routeLabel, useOptions } from "../../services/options.js";
import useApi from "../../services/useApi.js";

function Review({ item, decision, onDone, onClose }) {
  const { notify } = useFeedback();
  const buses = useApi(decision === "approve" ? "/buses/" : null, { route: item.route, status: "active", page_size: 500 });
  const send = async (values) => {
    await api.post(`/requests/${item.id}/${decision}/`, values);
    notify(decision === "approve" ? `${item.student_name} has a seat` : "Request rejected");
    onDone();
  };
  const summary = <p>{item.student_name} ({item.registration_number}) asked for <strong>{item.pickup_point_name}</strong> on {item.route_name}.{item.note && <span className="quote">“{item.note}”</span>}</p>;
  if (decision === "reject") {
    return (
      <Modal title="Reject request" onClose={onClose}>{summary}
        <Form fields={[{ name: "remarks", label: "Reason", type: "textarea", required: true, maxLength: 500, help: "The student sees this." }]} submitLabel="Reject request" onSubmit={send} onCancel={onClose} />
      </Modal>
    );
  }
  return (
    <Modal title="Approve and assign a bus" onClose={onClose}>{summary}
      <Load state={buses}>
        {({ results }) => (results.length ? (
          <Form submitLabel="Approve" onSubmit={send} onCancel={onClose} initial={{ bus: results.find((bus) => bus.seats_available)?.id }} fields={[
            { name: "bus", label: "Bus", type: "select", required: true, wide: true, options: results.map((bus) => ({ value: bus.id, label: `${bus.bus_number}, ${bus.seats_available} of ${bus.capacity} seats left` })) },
            { name: "remarks", label: "Message to the student", type: "textarea", maxLength: 500 },
          ]} />
        ) : <p className="alert alert-warning">No active bus runs this route. Assign one on the Buses page, then approve the request.</p>)}
      </Load>
    </Modal>
  );
}

export default function ManageRequests() {
  const [review, setReview] = useState(null);
  const [version, setVersion] = useState(0);
  const routes = useOptions("/routes/", routeLabel);
  return (
    <>
      <PageHeader title="Transport requests" text="Approve a request to give the student a seat, or reject it with a reason." />
      <DataTable path="/requests/" version={version} searchLabel="Search student, route or stop" empty="No transport requests yet" initialFilters={{ status: "pending" }}
        filters={[{ name: "status", label: "Status", options: REQUEST_STATUS }, { name: "route", label: "Route", options: routes }]}
        columns={[
          { label: "Student", render: (item) => <><strong>{item.student_name}</strong><small className="d-block muted">{item.registration_number}</small></> },
          { label: "Route", key: "route_name" },
          { label: "Pickup point", render: (item) => <>{item.pickup_point_name}{item.note && <small className="d-block muted">“{item.note}”</small>}</> },
          { label: "Sent", className: "text-nowrap", render: (item) => date(item.created_at) },
          { label: "Status", render: (item) => <><Badge value={item.status} />{item.admin_remarks && <small className="d-block muted mt-1">{item.admin_remarks}</small>}</> },
        ]}
        actions={(item) => (item.status === "pending" ? (
          <>
            <button type="button" className="btn btn-primary btn-sm me-2" onClick={() => setReview({ item, decision: "approve" })}>Approve</button>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setReview({ item, decision: "reject" })}>Reject</button>
          </>
        ) : <span className="muted">{item.reviewed_at ? `Reviewed ${date(item.reviewed_at)}` : "Withdrawn"}</span>)} />
      {review && <Review {...review} onClose={() => setReview(null)} onDone={() => { setReview(null); setVersion(version + 1); }} />}
    </>
  );
}
