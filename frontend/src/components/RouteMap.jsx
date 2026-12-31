import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";

import { plural } from "../services/format.js";
import { Empty } from "./ui.jsx";

export const CAMPUS = [31.3917, 74.2409];

function FitTo({ points }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => { map.fitBounds(L.latLngBounds(JSON.parse(key)), { padding: [30, 30], maxZoom: 14 }); }, [map, key]);
  return null;
}

/** Shows where stops are. It is a route map, not live tracking: no bus sends its position. */
export default function RouteMap({ stops, highlight }) {
  const placed = stops.filter((stop) => stop.latitude !== null && stop.longitude !== null);
  if (!placed.length) return <Empty icon="map" title="No map locations set for this route yet" />;
  // Some stops are only known to the nearest area, so stops at one position share a marker.
  const groups = new Map();
  placed.forEach((stop) => {
    const key = `${stop.latitude},${stop.longitude}`;
    groups.set(key, [...(groups.get(key) || []), stop]);
  });
  const markers = [...groups.values()].map((list) => ({
    list, position: [Number(list[0].latitude), Number(list[0].longitude)], mine: list.some((stop) => stop.id === highlight),
  }));
  const points = [...markers.map((marker) => marker.position), CAMPUS];
  const missing = stops.length - placed.length;
  return (
    <figure className="route-map">
      <MapContainer center={CAMPUS} zoom={12} scrollWheelZoom={false}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        <Polyline positions={points} pathOptions={{ color: "#1557b0", weight: 3, dashArray: "6 7", opacity: 0.75 }} />
        {markers.map(({ list, position, mine }) => (
          <CircleMarker key={list[0].id} center={position} radius={mine ? 10 : 7}
            pathOptions={{ color: "#fff", weight: 2, fillColor: mine ? "#b45309" : "#1557b0", fillOpacity: 1 }}>
            <Popup maxHeight={180}>{list.map((stop) => <div key={stop.id}><strong>{stop.name}</strong> {stop.area}</div>)}</Popup>
          </CircleMarker>
        ))}
        <CircleMarker center={CAMPUS} radius={11} pathOptions={{ color: "#fff", weight: 3, fillColor: "#0b2a5b", fillOpacity: 1 }}>
          <Popup><strong>University of Lahore</strong><br />Defence Road campus</Popup>
        </CircleMarker>
        <FitTo points={points} />
      </MapContainer>
      <figcaption>
        <i className="bi bi-info-circle me-1" aria-hidden="true" />
        Route map with approximate stop locations. The dashed line joins stops in order; it is not the exact road. This is not live bus tracking.
        {missing > 0 && ` ${plural(missing, "stop")} on this route ${missing === 1 ? "has" : "have"} no map location yet.`}
      </figcaption>
    </figure>
  );
}
