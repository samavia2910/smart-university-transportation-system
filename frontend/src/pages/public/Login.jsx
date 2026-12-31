import { Link, Navigate, useLocation } from "react-router-dom";

import Form from "../../components/Form.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const FIELDS = [
  { name: "email", label: "Email", type: "email", required: true, wide: true, autoComplete: "username" },
  { name: "password", label: "Password", type: "password", required: true, wide: true, autoComplete: "current-password" },
];

export default function Login() {
  const { user, login } = useAuth();
  const wanted = useLocation().state?.from;
  if (user) return <Navigate to={wanted?.startsWith(`/${user.role}`) ? wanted : `/${user.role}`} replace />;
  return (
    <div className="auth-page">
      <div className="panel auth-card"><div className="panel-body">
        <h1>Log in</h1>
        <p>Students, drivers and transport administrators all log in here.</p>
        <Form fields={FIELDS} submitLabel="Log in" onSubmit={login} />
        <p className="auth-alt">New student? <Link to="/register">Create an account</Link></p>
      </div></div>
    </div>
  );
}
