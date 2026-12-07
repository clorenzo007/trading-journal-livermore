import { api } from "./api";

// =======================
// NO-TRADE DAYS (scoped to the active account via x-account-id)
// =======================

export function getNoTradeDays() {
  return api("/no-trade-days");
}

export function createNoTradeDay(data) {
  return api("/no-trade-days", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateNoTradeDay(id, data) {
  return api(`/no-trade-days/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteNoTradeDay(id) {
  return api(`/no-trade-days/${id}`, { method: "DELETE" });
}
