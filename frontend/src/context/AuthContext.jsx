import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import api, { tokens } from "../services/api.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(tokens.refresh ? "loading" : "ready");

  const restore = useCallback(async () => {
    setStatus("loading");
    try {
      setUser((await api.get("/auth/me/")).data);
      setStatus("ready");
    } catch (error) {
      // Keep the saved session if the server is only unreachable.
      setStatus(error.response ? "ready" : "offline");
    }
  }, []);

  useEffect(() => {
    if (tokens.refresh) restore();
    const expire = () => setUser(null);
    window.addEventListener("session-expired", expire);
    return () => window.removeEventListener("session-expired", expire);
  }, [restore]);

  const value = useMemo(() => {
    const start = ({ data }) => {
      tokens.save(data);
      setUser(data.user);
      return data.user;
    };
    // A reply that arrives after logging out must not sign the person back in.
    const whileSignedIn = (action) => (tokens.refresh ? action() : undefined);
    return {
      user, setUser: (next) => whileSignedIn(() => setUser(next)), status, restore,
      login: async (form) => start(await api.post("/auth/login/", form, { anonymous: true })),
      register: async (form) => start(await api.post("/auth/register/", form, { anonymous: true })),
      changePassword: async (form) => {
        const reply = await api.post("/auth/change-password/", form);
        return whileSignedIn(() => start(reply));
      },
      logout: async () => {
        const { refresh } = tokens;
        tokens.clear();
        setUser(null);
        await api.post("/auth/logout/", { refresh }, { anonymous: true }).catch(() => {});
      },
    };
  }, [user, status, restore]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
