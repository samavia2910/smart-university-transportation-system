import { useState } from "react";

import CrudPage from "../../components/CrudPage.jsx";
import DataTable from "../../components/DataTable.jsx";
import Modal from "../../components/Modal.jsx";
import { Badge, PageHeader } from "../../components/ui.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api, { readError } from "../../services/api.js";
import { date } from "../../services/format.js";
import { AUDIENCES, CATEGORIES, routeLabel, useOptions, YES_NO } from "../../services/options.js";

export function ManageAnnouncements() {
  const routes = useOptions("/routes/", routeLabel);
  return (
    <CrudPage title="Announcements" text="Notices for students and drivers. Notices for everyone, with no route, also appear on the home page." path="/announcements/" noun="Announcement"
      nameOf={(item) => item.title} searchLabel="Search announcements" defaults={{ category: "general", audience: "all", is_published: true }}
      filters={[{ name: "category", label: "Category", options: CATEGORIES }, { name: "audience", label: "Audience", options: AUDIENCES }, { name: "is_published", label: "Status", options: YES_NO("Published", "Draft") }]}
      columns={[
        { label: "Announcement", render: (item) => <><strong>{item.title}</strong><small className="d-block muted clamp">{item.body}</small></> },
        { label: "Category", render: (item) => <Badge value={item.category} label={item.category_label} /> },
        { label: "Sent to", className: "col-roomy", render: (item) => <>{item.audience_label}<small className="d-block muted">{item.route_name || "All routes"}</small></> },
        { label: "Date", className: "text-nowrap", render: (item) => date(item.created_at) },
        { label: "Status", render: (item) => <Badge value={item.is_published ? "published" : "draft"} /> },
      ]}
      fields={[
        { name: "title", label: "Title", required: true, wide: true, maxLength: 150 },
        { name: "body", label: "Message", type: "textarea", required: true, maxLength: 3000 },
        { name: "category", label: "Category", type: "select", required: true, options: CATEGORIES },
        { name: "audience", label: "Send to", type: "select", required: true, options: AUDIENCES },
        { name: "route", label: "Only people on this route", type: "select", nullable: true, wide: true, placeholder: "All routes", options: routes },
        { name: "is_published", label: "Published", type: "checkbox" },
      ]} />
  );
}

export function Messages() {
  const [open, setOpen] = useState(null);
  const [version, setVersion] = useState(0);
  const { notify, confirm } = useFeedback();
  const change = async (request, done) => {
    try { await request(); if (done) notify(done); } catch (error) { notify(readError(error).message, "error"); }
    setVersion((old) => old + 1);
  };
  const read = (item) => {
    setOpen(item);
    if (!item.is_read) change(() => api.patch(`/contact-messages/${item.id}/`, { is_read: true }));
  };
  const remove = async (item) => {
    if (await confirm({ title: "Delete message?", message: `The message from ${item.name} will be deleted permanently.` })) {
      change(() => api.delete(`/contact-messages/${item.id}/`), "Message deleted");
    }
  };
  return (
    <>
      <PageHeader title="Contact messages" text="Messages sent from the public contact page." />
      <DataTable path="/contact-messages/" version={version} searchLabel="Search messages" empty="No messages yet" filters={[{ name: "is_read", label: "Status", options: YES_NO("Read", "Unread") }]}
        columns={[
          { label: "From", render: (item) => <><strong>{item.name}</strong><small className="d-block muted">{item.email}</small></> },
          { label: "Subject", render: (item) => (item.is_read ? item.subject : <strong>{item.subject}</strong>) },
          { label: "Received", className: "text-nowrap", render: (item) => date(item.created_at) },
          { label: "Status", render: (item) => <Badge value={item.is_read ? "published" : "pending"} label={item.is_read ? "Read" : "Unread"} /> },
        ]}
        actions={(item) => (
          <>
            <button type="button" className="btn btn-light btn-sm me-1" onClick={() => read(item)}>Open</button>
            <button type="button" className="icon-btn danger" aria-label={`Delete message from ${item.name}`} onClick={() => remove(item)}><i className="bi bi-trash3" /></button>
          </>
        )} />
      {open && (
        <Modal title={open.subject} onClose={() => setOpen(null)}>
          <p className="muted">{open.name}, {date(open.created_at)}</p><p className="prewrap">{open.message}</p>
          <div className="form-actions"><a className="btn btn-primary" href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`}>Reply by email</a></div>
        </Modal>
      )}
    </>
  );
}
