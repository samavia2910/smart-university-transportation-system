import { Badge, Empty, Load, PageHeader, Panel, Stat } from "../../components/ui.jsx";
import { useFeedback } from "../../context/FeedbackContext.jsx";
import api, { readError } from "../../services/api.js";
import { downloadCsv, money, month } from "../../services/format.js";
import useApi from "../../services/useApi.js";
import SeatUse from "./SeatUse.jsx";

const Download = ({ onClick }) => <button type="button" className="btn btn-light btn-sm no-print" onClick={onClick}><i className="bi bi-download me-1" aria-hidden="true" />CSV</button>;

function Table({ head, rows }) {
  if (!rows.length) return <Empty title="No records yet" />;
  return (
    <div className="table-responsive"><table className="table">
      <thead><tr>{head.map((label) => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={head[index]}>{cell}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

export default function Reports() {
  const state = useApi("/reports/");
  const { notify } = useFeedback();
  const downloadStudents = async () => {
    try {
      const rows = [];
      for (let page = 1, next = true; next; page += 1) {
        const { data } = await api.get("/students/", { params: { page, page_size: 500 } });
        rows.push(...data.results);
        next = data.next;
      }
      downloadCsv("students.csv", [["Registration number", "Name", "Email", "Phone", "Department", "Semester", "Bus", "Route", "Pickup point"],
        ...rows.map((row) => [row.registration_number, row.full_name, row.email, row.phone, row.department, row.semester, row.assignment?.bus_number, row.assignment?.route_name, row.assignment?.pickup_point_name])]);
    } catch (error) { notify(readError(error).message, "error"); }
  };
  return (
    <>
      <PageHeader title="Reports and statistics" text="Live figures from the transport database.">
        <button type="button" className="btn btn-outline-primary" onClick={downloadStudents}><i className="bi bi-download me-2" aria-hidden="true" />Student list</button>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}><i className="bi bi-printer me-2" aria-hidden="true" />Print</button>
      </PageHeader>
      <Load state={state}>
        {(data) => {
          const routeRows = data.routes.map((r) => [r.code, r.name, r.stops, r.buses, r.seats, r.students, r.pending]);
          const routeHead = ["Code", "Route", "Stops", "Buses", "Seats", "Students", "Pending requests"];
          const feeHead = ["Month", "Students billed", "Paid", "Billed", "Collected", "Outstanding"];
          const feeRows = (format) => data.fees.map((f) => [month(f.month), f.students, f.paid, format(f.billed), format(f.collected), format(f.billed - f.collected)]);
          return (
            <>
              <div className="stats">
                <Stat icon="hourglass-split" label="Pending requests" value={data.requests.pending} /><Stat icon="check-circle" label="Approved" value={data.requests.approved} />
                <Stat icon="x-circle" label="Rejected" value={data.requests.rejected} /><Stat icon="dash-circle" label="Cancelled" value={data.requests.cancelled} />
              </div>
              <Panel title="Seats assigned by route"><SeatUse routes={data.routes} /></Panel>
              <Panel title="Route report" flush action={<Download onClick={() => downloadCsv("routes.csv", [routeHead, ...routeRows])} />}><Table head={routeHead} rows={routeRows} /></Panel>
              <Panel title="Bus report" flush action={<Download onClick={() => downloadCsv("buses.csv", [["Bus", "Route", "Driver", "Capacity", "Assigned", "Status"], ...data.buses.map((b) => [b.bus_number, b.route_name, b.driver_name, b.capacity, b.seats_taken, b.status_label])])} />}>
                <Table head={["Bus", "Route", "Driver", "Capacity", "Assigned", "Status"]} rows={data.buses.map((b) => [b.bus_number, b.route_name || "–", b.driver_name || "–", b.capacity, b.seats_taken, <Badge key="s" value={b.status} label={b.status_label} />])} />
              </Panel>
              <div className="dash-grid even">
                <Panel title="Fee summary" flush action={<Download onClick={() => downloadCsv("fees.csv", [feeHead, ...feeRows(Number)])} />}><Table head={feeHead} rows={feeRows(money)} /></Panel>
                <Panel title="Students by department" flush><Table head={["Department", "Registered", "With a bus"]} rows={data.departments.map((d) => [d.department, d.students, d.assigned])} /></Panel>
              </div>
            </>
          );
        }}
      </Load>
    </>
  );
}
