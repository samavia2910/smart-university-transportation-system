import { Link, Navigate } from "react-router-dom";

import Form from "../../components/Form.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const PHONE = { type: "tel", pattern: "\\+?[0-9]{10,14}", title: "10 to 14 digits, for example 03001234567" };
const FIELDS = [
  { name: "first_name", label: "First name", required: true, autoComplete: "given-name" },
  { name: "last_name", label: "Last name", required: true, autoComplete: "family-name" },
  { name: "registration_number", label: "Registration number", required: true, inputMode: "numeric", pattern: "[0-9]{8}", title: "8 digits", help: "The 8 digits on your student card" },
  { name: "phone", label: "Phone", required: true, autoComplete: "tel", placeholder: "03001234567", ...PHONE },
  { name: "department", label: "Department", required: true, maxLength: 100 },
  { name: "semester", label: "Semester", type: "number", required: true, min: 1, max: 12 },
  { name: "address", label: "Home address", wide: true, maxLength: 255, autoComplete: "street-address" },
  { name: "email", label: "Email", type: "email", required: true, wide: true, autoComplete: "username" },
  { name: "password", label: "Password", type: "password", required: true, minLength: 8, autoComplete: "new-password", help: "At least 8 characters, not only numbers" },
  { name: "confirm_password", label: "Confirm password", type: "password", required: true, autoComplete: "new-password" },
];

export default function Register() {
  const { user, register } = useAuth();
  if (user) return <Navigate to={`/${user.role}`} replace />;
  return (
    <div className="auth-page">
      <div className="panel auth-card wide"><div className="panel-body">
        <h1>Student registration</h1>
        <p>Drivers and administrators get their accounts from the transport office.</p>
        <Form fields={FIELDS} submitLabel="Create account" onSubmit={register} />
        <p className="auth-alt">Already registered? <Link to="/login">Log in</Link></p>
      </div></div>
    </div>
  );
}
