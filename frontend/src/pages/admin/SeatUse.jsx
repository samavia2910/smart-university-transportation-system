import { Empty } from "../../components/ui.jsx";

/** Assigned students against active seats for each route. The numbers are always printed beside the bar. */
export default function SeatUse({ routes }) {
  if (!routes.length) return <Empty icon="signpost" title="Add a route to see its seat use" />;
  return (
    <ul className="seat-use">
      {routes.map((route) => {
        const share = route.seats ? Math.min((route.students / route.seats) * 100, 100) : 0;
        return (
          <li key={route.id} title={`${route.name}: ${route.students} of ${route.seats} seats assigned, ${route.pending} pending`}>
            <span className="seat-name"><strong>{route.code}</strong> {route.name}</span>
            <span className="bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></span>
            <span className="seat-value">{route.seats ? `${route.students} / ${route.seats}` : "No bus"}</span>
          </li>
        );
      })}
    </ul>
  );
}
