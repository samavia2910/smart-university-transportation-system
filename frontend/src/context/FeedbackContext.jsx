import { createContext, useCallback, useContext, useMemo, useState } from "react";

import Modal from "../components/Modal.jsx";

const FeedbackContext = createContext(null);
export const useFeedback = () => useContext(FeedbackContext);

/** Success and error notifications, plus the confirmation dialog used before deleting. */
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);

  const notify = useCallback((message, type = "success") => {
    const id = crypto.randomUUID();
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), type === "error" ? 7000 : 4000);
  }, []);

  const confirm = useCallback((options) => new Promise((resolve) => {
    setQuestion({ ...options, resolve });
  }), []);

  const answer = (value) => {
    question.resolve(value);
    setQuestion(null);
  };

  const value = useMemo(() => ({ notify, confirm }), [notify, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {question && (
        <Modal title={question.title} onClose={() => answer(false)} small>
          <p className="mb-4">{question.message}</p>
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-light" onClick={() => answer(false)}>Keep it</button>
            <button type="button" className="btn btn-danger" onClick={() => answer(true)} autoFocus>
              {question.action || "Delete"}
            </button>
          </div>
        </Modal>
      )}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast-card ${toast.type}`}>
            <i className={`bi ${toast.type === "error" ? "bi-exclamation-circle-fill" : "bi-check-circle-fill"}`} />
            <span>{toast.message}</span>
            <button type="button" aria-label="Dismiss"
              onClick={() => setToasts((list) => list.filter((item) => item.id !== toast.id))}>
              <i className="bi bi-x-lg" />
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}
