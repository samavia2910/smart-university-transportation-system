import { useState } from "react";

import { Load, NoticeList, PageHeader, Panel } from "../../components/ui.jsx";
import { CATEGORIES } from "../../services/options.js";
import useApi from "../../services/useApi.js";

export default function Announcements() {
  const [category, setCategory] = useState("");
  const [size, setSize] = useState(10);
  const state = useApi("/announcements/", { page_size: size, ...(category && { category }) });
  return (
    <>
      <PageHeader title="Announcements" text="Notices from the transport office for you and your route.">
        <select className="form-select" aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </PageHeader>
      <Panel>
        <Load state={state}>{(data) => (
          <>
            <NoticeList items={data.results} />
            {data.next && <button type="button" className="btn btn-light w-100 mt-3" onClick={() => setSize(size + 10)}>Show older notices</button>}
          </>
        )}</Load>
      </Panel>
    </>
  );
}
