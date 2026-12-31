import { useNavigate, useSearchParams } from "react-router-dom";

import Form from "../../components/Form.jsx";
import { Badge, Load, PageHeader, Panel } from "../../components/ui.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api from "../../services/api.js";
import { money } from "../../services/format.js";
import { routeLabel } from "../../services/options.js";
import useApi from "../../services/useApi.js";

export default function RequestTransport() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useFeedback();
  const routes = useApi("/routes/", { page_size: 500 });
  const pending = useApi("/requests/", { status: "pending" });

  const send = async ({ pickup_point, note }) => {
    await api.post("/requests/", { pickup_point, note });
    notify("Request sent to the transport office");
    navigate("/student/my-requests");
  };

  const fields = (list) => (values) => {
    const route = list.find((item) => String(item.id) === String(values.route));
    const stops = route?.pickup_points || [];
    // A stop chosen before switching route no longer applies.
    const stop = stops.find((item) => String(item.id) === String(values.pickup_point));
    return [
      { name: "route", label: "Preferred route", type: "select", required: true, wide: true, options: list.map((item) => ({ value: item.id, label: routeLabel(item) })) },
      {
        name: "pickup_point", label: "Pickup point", type: "select", required: true, wide: true, disabled: !route,
        placeholder: route ? "Choose your stop" : "Choose a route first",
        options: stops.map((item) => ({ value: item.id, label: item.area && item.area !== item.name ? `${item.name}, ${item.area}` : item.name })),
        help: stop && `Fare for this stop: ${money(stop.fare)}`,
      },
      { name: "note", label: "Note for the office", type: "textarea", maxLength: 500, placeholder: "Anything the office should know, such as class timings" },
    ];
  };

  return (
    <>
      <PageHeader title="Request transport" text="Choose where you get on. The transport office will assign you a bus." />
      <Load state={pending}>
        {({ results: [waiting] }) => (waiting ? (
          <Panel title="You already have a request waiting" action={<Badge value="pending" />}>
            <p>You asked for <strong>{waiting.pickup_point_name}</strong> on {waiting.route_name}. You can send another once this one is decided, or cancel it first.</p>
            <button type="button" className="btn btn-primary" onClick={() => navigate("/student/my-requests")}>Go to my requests</button>
          </Panel>
        ) : (
          <div className="form-panel"><Panel>
            <Load state={routes}>{({ results }) => <Form fields={fields(results)} initial={{ route: params.get("route") || "" }} submitLabel="Send request" onSubmit={send} />}</Load>
            <p className="muted mt-3 mb-0">Not sure which route to pick? Search your area on the Routes page first.</p>
          </Panel></div>
        ))}
      </Load>
    </>
  );
}
