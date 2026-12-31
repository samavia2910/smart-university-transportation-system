import { useCallback, useEffect, useRef, useState } from "react";

import api, { readError } from "./api.js";

/** Loads a GET endpoint and reloads when the path or params change. Pass null to skip. */
export default function useApi(path, params) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: "" });
  const key = JSON.stringify(params || {});
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current; // Ignore replies that arrive after a newer request.
    if (!path) return setState({ data: null, loading: false, error: "" });
    setState((old) => ({ ...old, loading: true, error: "" }));
    try {
      const { data } = await api.get(path, { params: JSON.parse(key) });
      if (id === latest.current) setState({ data, loading: false, error: "" });
    } catch (error) {
      if (id === latest.current) setState({ data: null, loading: false, error: readError(error).message });
    }
  }, [path, key]);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  return { ...state, reload };
}
