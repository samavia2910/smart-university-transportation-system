import { useEffect, useState } from "react";

import useApi from "../services/useApi.js";
import { Empty, Load } from "./ui.jsx";

const PAGE_SIZE = 10;

/** A searchable, filterable, paginated table backed by a list endpoint. */
export default function DataTable({ path, columns, filters = [], actions, searchLabel = "Search", version, empty, initialFilters }) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState(initialFilters || {});
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const active = Object.fromEntries(Object.entries(chosen).filter(([, value]) => value !== ""));
  const state = useApi(path, { page, page_size: PAGE_SIZE, ...(search && { search }), ...active });

  useEffect(() => { if (version) state.reload(); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  // Deleting the last row of the last page leaves that page empty, so step back.
  useEffect(() => { if (state.error && page > 1) setPage(page - 1); }, [state.error]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = state.data?.count || 0;
  const pages = Math.max(Math.ceil(count / PAGE_SIZE), 1);
  return (
    <section className="panel">
      <div className="table-tools">
        <div className="search-box">
          <i className="bi bi-search" aria-hidden="true" />
          <input type="search" className="form-control" placeholder={searchLabel} aria-label={searchLabel}
            value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        {filters.map((filter) => (
          <select key={filter.name} className="form-select" aria-label={filter.label} value={chosen[filter.name] ?? ""}
            onChange={(event) => { setChosen({ ...chosen, [filter.name]: event.target.value }); setPage(1); }}>
            <option value="">{filter.label}: all</option>
            {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        ))}
      </div>
      <Load state={state}>
        {({ results }) => (results.length ? (
          <div className={`table-responsive ${state.loading ? "refreshing" : ""}`}>
            <table className="table">
              <thead><tr>{columns.map((column) => <th key={column.label}>{column.label}</th>)}{actions && <th className="text-end">Actions</th>}</tr></thead>
              <tbody>
                {results.map((row) => (
                  <tr key={row.id}>
                    {columns.map((column) => <td key={column.label} className={column.className}>{column.render ? column.render(row) : row[column.key] ?? "–"}</td>)}
                    {actions && <td className="text-end text-nowrap">{actions(row)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={search || Object.keys(active).length ? "Nothing matches your search" : empty || "Nothing here yet"} />
        ))}
      </Load>
      {count > 0 && (
        <footer className="table-foot">
          <span>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, count)} of {count}</span>
          <div>
            <button type="button" className="btn btn-light btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" className="btn btn-light btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </footer>
      )}
    </section>
  );
}
