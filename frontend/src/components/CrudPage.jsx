import { useState } from "react";

import { useFeedback } from "../context/FeedbackContext.jsx";
import api, { readError } from "../services/api.js";
import DataTable from "./DataTable.jsx";
import Form from "./Form.jsx";
import Modal from "./Modal.jsx";
import { PageHeader } from "./ui.jsx";

/**
 * A management screen for one kind of record: list, search, add, edit and delete.
 * `noun` names the record, `nameOf(row)` identifies one, `fields` describes the form.
 */
export default function CrudPage({
  title, text, path, noun, nameOf, columns, fields, filters, defaults = {}, toForm = (row) => row,
  toPayload = (values) => values, deleteWarning, canCreate = true, headerActions, rowActions, searchLabel, onSaved,
}) {
  const [editing, setEditing] = useState(null); // null, "new" or the row being edited
  const [version, setVersion] = useState(0);
  const { notify, confirm } = useFeedback();
  const refresh = () => { setVersion((old) => old + 1); onSaved?.(); };
  const isNew = editing === "new";

  const save = async (values) => {
    const payload = toPayload(values, isNew);
    if (isNew) await api.post(path, payload);
    else await api.patch(`${path}${editing.id}/`, payload);
    notify(isNew ? `${noun} added` : `${noun} updated`);
    setEditing(null);
    refresh();
  };
  const remove = async (row) => {
    const message = `${nameOf(row)} will be deleted permanently.${deleteWarning ? ` ${deleteWarning}` : ""}`;
    if (!await confirm({ title: `Delete ${noun.toLowerCase()}?`, message })) return;
    try {
      await api.delete(`${path}${row.id}/`);
      notify(`${noun} deleted`);
      refresh();
    } catch (error) { notify(readError(error).message, "error"); }
  };

  return (
    <>
      <PageHeader title={title} text={text}>
        {headerActions?.(refresh)}
        {canCreate && <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><i className="bi bi-plus-lg me-1" aria-hidden="true" />Add {noun.toLowerCase()}</button>}
      </PageHeader>
      <DataTable path={path} columns={columns} filters={filters} version={version} searchLabel={searchLabel} empty={`No ${title.toLowerCase()} yet`}
        actions={(row) => (
          <>
            {rowActions?.(row, refresh)}
            <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${nameOf(row)}`} onClick={() => setEditing(row)}><i className="bi bi-pencil" /></button>
            <button type="button" className="icon-btn danger" title="Delete" aria-label={`Delete ${nameOf(row)}`} onClick={() => remove(row)}><i className="bi bi-trash3" /></button>
          </>
        )} />
      {editing && (
        <Modal title={isNew ? `Add ${noun.toLowerCase()}` : `Edit ${nameOf(editing)}`} onClose={() => setEditing(null)}>
          <Form fields={typeof fields === "function" ? (values) => fields(values, isNew) : fields} initial={isNew ? defaults : toForm(editing)}
            submitLabel={isNew ? `Add ${noun.toLowerCase()}` : "Save changes"} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </>
  );
}
