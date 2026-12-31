import { useState } from "react";

import Form from "../../components/Form.jsx";
import api from "../../services/api.js";

const FIELDS = [
  { name: "name", label: "Your name", required: true, maxLength: 120, autoComplete: "name" },
  { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
  { name: "subject", label: "Subject", required: true, maxLength: 150, wide: true },
  { name: "message", label: "Message", type: "textarea", required: true, maxLength: 3000 },
];

export default function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <div className="container section two-col">
      <div>
        <h1>Contact the transport office</h1>
        <p className="lead">Ask about a route, report a problem or suggest a new stop. Messages go straight to the transport administrators.</p>
        <ul className="contact-list">
          <li><i className="bi bi-geo-alt" aria-hidden="true" /><span><strong>Campus</strong>The University of Lahore, Defence Road, Lahore</span></li>
          <li><i className="bi bi-person-circle" aria-hidden="true" /><span><strong>Already registered?</strong>Log in to check a request, your bus or your fees.</span></li>
        </ul>
      </div>
      <div className="panel"><div className="panel-body">
        {sent ? (
          <div className="empty"><i className="bi bi-check-circle" aria-hidden="true" /><h2>Message sent</h2>
            <p>The transport office will read it and can reply to your email address.</p>
            <button type="button" className="btn btn-outline-primary" onClick={() => setSent(false)}>Send another</button>
          </div>
        ) : (
          <Form fields={FIELDS} submitLabel="Send message"
            onSubmit={async (values) => { await api.post("/contact-messages/", values, { anonymous: true }); setSent(true); }} />
        )}
      </div></div>
    </div>
  );
}
