import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import RouteMap from "../../components/RouteMap.jsx";
import { Empty, Load, PageHeader, Panel, ScheduleTable, StopLine, timesOf } from "../../components/ui.jsx";
import { areas, money, plural } from "../../services/format.js";
import useApi from "../../services/useApi.js";

function RouteDetail({ route }) {
  const schedules = useApi("/schedules/", { bus__route: route.id, page_size: 100 });
  const morning = schedules.data?.results.find((trip) => trip.direction === "to_campus");
  const fares = route.pickup_points.map((stop) => Number(stop.fare));
  return (
    <div className="route-detail">
      <Panel title={`${route.code} – ${route.name}`} action={<Link className="btn btn-primary btn-sm" to={`/student/request?route=${route.id}`}>Request this route</Link>}>
        {route.description && <p>{route.description}</p>}
        <dl className="facts row-facts">
          <div><dt>Stops</dt><dd>{route.pickup_points.length}</dd></div>
          <div><dt>Buses</dt><dd>{route.buses.map((bus) => bus.bus_number).join(", ") || "None yet"}</dd></div>
          {fares.length > 0 && <div><dt>Fare</dt><dd>{money(Math.min(...fares))}{Math.max(...fares) !== Math.min(...fares) && ` to ${money(Math.max(...fares))}`}</dd></div>}
        </dl>
        <RouteMap stops={route.pickup_points} />
      </Panel>
      <Panel title="Pickup points" action={morning && <span className="muted">Morning times</span>}><StopLine stops={route.pickup_points} times={timesOf(morning)} /></Panel>
      <Panel title="Schedule" flush><Load state={schedules}>{(data) => <ScheduleTable schedules={data.results} />}</Load></Panel>
    </div>
  );
}

export default function RoutesAndStops() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState("");
  const state = useApi("/routes/", { page_size: 500 });
  const query = text.trim().toLowerCase();
  return (
    <>
      <PageHeader title="Routes and pickup points" text="Search for your stop or area, then open a route to see its map and timings." />
      <Load state={state}>
        {({ results }) => {
          const found = results.map((route) => ({
            route,
            stops: query ? route.pickup_points.filter((stop) => `${stop.name} ${stop.area}`.toLowerCase().includes(query)) : [],
          })).filter(({ route, stops }) => !query || stops.length || `${route.code} ${route.name}`.toLowerCase().includes(query));
          const selected = results.find((route) => String(route.id) === params.get("route"))
            || found[0]?.route;
          return (
            <div className="split">
              <aside className="panel route-list">
                <div className="search-box">
                  <i className="bi bi-search" aria-hidden="true" />
                  <input type="search" className="form-control" placeholder="Search stop, area or route" aria-label="Search stop, area or route" value={text}
                    onChange={(event) => { setText(event.target.value); setParams({}, { replace: true }); }} />
                </div>
                <ul>
                  {found.map(({ route, stops }) => (
                    <li key={route.id}>
                      <button type="button" className={route.id === selected?.id ? "active" : ""} onClick={() => setParams({ route: route.id }, { replace: true })}>
                        <span className="route-chip">{route.code}</span>
                        <span><strong>{route.name}</strong>
                          <small>{stops.length ? stops.slice(0, 3).map((stop) => stop.name).join(", ") : `${plural(route.pickup_points.length, "stop")} · ${areas(route.pickup_points).slice(0, 2).join(", ")}`}</small></span>
                      </button>
                    </li>
                  ))}
                  {!found.length && <li className="p-3 muted">No route or stop matches “{text}”.</li>}
                </ul>
              </aside>
              {selected ? <RouteDetail key={selected.id} route={selected} /> : <Panel><Empty icon="signpost" title="Choose a route" /></Panel>}
            </div>
          );
        }}
      </Load>
    </>
  );
}
