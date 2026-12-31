import { useState } from "react";

import Form from "../../components/Form.jsx";
import { PageHeader, Panel } from "../../components/ui.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api from "../../services/api.js";
import { date } from "../../services/format.js";

const USER_FIELDS = [
  { name: "first_name", label: "First name", required: true, maxLength: 150 },
  { name: "last_name", label: "Last name", maxLength: 150 },
  { name: "phone", label: "Phone", type: "tel", pattern: "\\+?[0-9]{10,14}", title: "10 to 14 digits, for example 03001234567" },
];
const STUDENT_FIELDS = [
  { name: "department", label: "Department", required: true, maxLength: 100 },
  { name: "semester", label: "Semester", type: "number", required: true, min: 1, max: 12 },
  { name: "address", label: "Home address", wide: true, maxLength: 255 },
];
const PASSWORD_FIELDS = [
  { name: "current_password", label: "Current password", type: "password", required: true, wide: true, autoComplete: "current-password" },
  { name: "new_password", label: "New password", type: "password", required: true, wide: true, minLength: 8, autoComplete: "new-password", help: "At least 8 characters. Other devices will be signed out." },
];

export default function Profile() {
  const { user, setUser, changePassword } = useAuth();
  const { notify } = useFeedback();
  const [formKey, setFormKey] = useState(0);
  const student = user.role === "student";

  const save = async ({ first_name, last_name, phone, ...profile }) => {
    const { data } = await api.patch("/auth/me/", { first_name, last_name, phone, ...(student && { profile }) });
    setUser(data);
    notify("Profile updated");
  };
  const savePassword = async (values) => {
    await changePassword(values);
    setFormKey(formKey + 1);
    notify("Password changed");
  };
  return (
    <>
      <PageHeader title="Profile settings" text="Keep your contact details up to date so the transport office can reach you." />
      <div className="dash-grid">
        <Panel title="Your details">
          <dl className="facts mb-4">
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            {student && <div><dt>Registration number</dt><dd>{user.profile.registration_number}</dd></div>}
            {user.role === "driver" && user.profile && <><div><dt>Licence</dt><dd>{user.profile.license_number}</dd></div><div><dt>Licence expiry</dt><dd>{date(user.profile.license_expiry)}</dd></div></>}
          </dl>
          <Form fields={student ? [...USER_FIELDS, ...STUDENT_FIELDS] : USER_FIELDS} initial={{ ...user, ...user.profile }} submitLabel="Save changes" onSubmit={save} />
        </Panel>
        <Panel title="Change password"><Form key={formKey} fields={PASSWORD_FIELDS} submitLabel="Change password" onSubmit={savePassword} /></Panel>
      </div>
    </>
  );
}
