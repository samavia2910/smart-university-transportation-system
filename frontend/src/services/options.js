import useApi from "./useApi.js";

/** Loads every record of a list endpoint for use in a select box. */
export function useOptions(path, toLabel, params) {
  const { data } = useApi(path, { page_size: 500, ...params });
  return (data?.results || []).map((item) => ({ value: item.id, label: toLabel(item), item }));
}

export const choices = (map) => Object.entries(map).map(([value, label]) => ({ value, label }));
export const routeLabel = (route) => `${route.code} – ${route.name}`;

export const DIRECTIONS = choices({ to_campus: "To campus", from_campus: "From campus" });
export const DAYS = choices({ weekdays: "Monday to Friday", saturday: "Saturday", daily: "Monday to Saturday" });
export const BUS_STATUS = choices({ active: "Active", maintenance: "Under maintenance", inactive: "Inactive" });
export const REQUEST_STATUS = choices({ pending: "Pending", approved: "Approved", rejected: "Rejected", cancelled: "Cancelled" });
export const CATEGORIES = choices({ general: "General", schedule: "Schedule change", delay: "Delay", urgent: "Urgent" });
export const AUDIENCES = choices({ all: "Everyone", students: "Students", drivers: "Drivers" });
export const YES_NO = (yes, no) => [{ value: "true", label: yes }, { value: "false", label: no }];
