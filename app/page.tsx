import type {
  DiscrepancyEvent,
  DiscrepancyStatus,
  StockDiscrepancy,
} from "@/db/discrepancies";
import { getDashboardData } from "@/db/discrepancies";
import { ResolutionFields } from "./resolution-fields";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const issueTypes = [
  "Stock count mismatch",
  "Missing stock",
  "Extra stock found",
  "Damaged stock",
  "Wrong SKU or location",
  "Customer order affected",
  "Other",
];

const statusLabels: Record<DiscrepancyStatus, string> = {
  logged: "Logged",
  seen: "Office seen",
  stock_adjusted: "Stock taken out",
  resolved: "Resolved",
};

type PageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

function todayUkDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatDay(dateText: string) {
  const [year, month, day] = dateText.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  }).format(new Date(value));
}

function groupByDay(records: StockDiscrepancy[]) {
  const groups = new Map<string, StockDiscrepancy[]>();
  for (const record of records) {
    groups.set(record.discrepancyDate, [
      ...(groups.get(record.discrepancyDate) ?? []),
      record,
    ]);
  }

  return Array.from(groups.entries()).map(([date, rows]) => ({ date, rows }));
}

function statusClass(status: DiscrepancyStatus) {
  return `status status-${status}`;
}

function eventLine(event: DiscrepancyEvent) {
  const quantity =
    typeof event.quantity === "number" ? ` (${event.quantity})` : "";
  const actor = event.actor ? ` by ${event.actor}` : "";
  const note = event.note ? ` - ${event.note}` : "";
  return `${event.eventType}${quantity}${actor}${note}`;
}

export default async function Home({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const { records, eventsByRecord } = await getDashboardData();
  const groupedRecords = groupByDay(records);
  const today = todayUkDate();
  const openCount = records.filter((record) => record.status !== "resolved").length;
  const resolvedCount = records.length - openCount;
  const totalUnits = records.reduce((sum, record) => sum + record.quantity, 0);
  const adjustedUnits = records.reduce(
    (sum, record) => sum + record.stockTakenOutQuantity,
    0
  );

  return (
    <>
<aside className="rs-sidebar" aria-label="RS Electrical systems"><div className="rs-brand"><span className="rs-monogram">RS</span><div>RS ELECTRICAL<small>SUPPLIES</small></div></div><p className="rs-nav-label">WORKSPACE</p><nav aria-label="Workspace"><a href="https://rs-electrical-routes.rs-electrica-3196.chatgpt.site/">Route planner</a><a href="https://rs-product-publisher.netlify.app/">Stock Sync</a><a href="https://rs-product-publisher.netlify.app/preorders/">Pre-orders</a><a href="https://discrepency.netlify.app/" aria-current="page">Discrepancies</a></nav><div className="rs-sidebar-footer">RS Electrical Supplies<small>Staff workspace</small></div></aside>
<main className="min-h-screen rs-main">
      <header className="topbar">
        <div>
          <p className="eyebrow">Warehouse stock control</p>
          <h1>Discrepancies</h1>
        </div>
        <div className="date-pill">{formatDay(today)}</div>
      </header>

      <div className="workspace">
        {params.error ? <p className="error-banner">{params.error}</p> : null}

        <section className="entry-grid" aria-label="Stock discrepancy entry">
          <form className="entry-panel" action="/api/discrepancies" method="post">
            <input type="hidden" name="intent" value="create" />
            <div className="panel-heading">
              <h2>Log discrepancy</h2>
              <span>Warehouse entry</span>
            </div>

            <div className="form-grid">
              <label>
                SKU
                <input name="sku" placeholder="ABC-123" required />
              </label>
              <label>
                Quantity
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  required
                />
              </label>
              <label>
                Date
                <input
                  name="discrepancyDate"
                  type="date"
                  defaultValue={todayUkDate()}
                  required
                />
              </label>
              <label>
                Issue
                <select name="issueType" defaultValue={issueTypes[0]}>
                  {issueTypes.map((issue) => (
                    <option key={issue}>{issue}</option>
                  ))}
                </select>
              </label>
              <label className="span-2">
                Logged by
                <input name="reportedBy" placeholder="Warehouse name" required />
              </label>
              <label className="span-2">
                Notes
                <textarea
                  name="warehouseNote"
                  rows={3}
                  placeholder="Location, order number, or what was found"
                />
              </label>
            </div>

            <button className="primary-button" type="submit">
              Save discrepancy
            </button>
          </form>

          <aside className="summary-panel" aria-label="Discrepancy totals">
            <div className="metric">
              <span>Open</span>
              <strong>{openCount}</strong>
            </div>
            <div className="metric">
              <span>Resolved</span>
              <strong>{resolvedCount}</strong>
            </div>
            <div className="metric">
              <span>Units logged</span>
              <strong>{totalUnits}</strong>
            </div>
            <div className="metric">
              <span>Units taken out</span>
              <strong>{adjustedUnits}</strong>
            </div>
          </aside>
        </section>

        <section className="records" aria-label="Logged discrepancies">
          <div className="records-heading">
            <h2>Daily log</h2>
            <span>{records.length} records</span>
          </div>

          {groupedRecords.length === 0 ? (
            <div className="empty-state">
              <h3>No discrepancies logged</h3>
              <p>New warehouse entries will appear here by day.</p>
            </div>
          ) : (
            groupedRecords.map((group) => (
              <details
                className="day-section"
                key={group.date}
                open={group.date === today}
              >
                <summary className="day-heading">
                  <span className="day-title">{formatDay(group.date)}</span>
                  <span className="day-count">{group.rows.length} logged</span>
                </summary>

                <div className="record-list">
                  {group.rows.map((record) => (
                    <article className="record-card" key={record.id}>
                      <div className="record-main">
                        <div>
                          <div className="sku-line">
                            <strong>{record.sku}</strong>
                            <span className={statusClass(record.status)}>
                              {statusLabels[record.status]}
                            </span>
                          </div>
                          <p className="record-meta">
                            {record.issueType} - Qty {record.quantity} - Logged
                            by {record.reportedBy}
                          </p>
                        </div>
                        <div className="record-dates">
                          <span>{formatDateTime(record.createdAt)}</span>
                          {record.stockTakenOutQuantity > 0 ? (
                            <strong>{record.stockTakenOutQuantity} taken out</strong>
                          ) : null}
                        </div>
                      </div>

                      {record.warehouseNote ? (
                        <p className="note-block">{record.warehouseNote}</p>
                      ) : null}

                      <div className="record-tools">
                        {record.status === "resolved" ? (
                          <form action="/api/discrepancies" method="post">
                            <input
                              type="hidden"
                              name="intent"
                              value="undo-resolved"
                            />
                            <input type="hidden" name="id" value={record.id} />
                            <button className="secondary-button" type="submit">
                              Undo resolved
                            </button>
                          </form>
                        ) : null}
                        <form action="/api/discrepancies" method="post">
                          <input
                            type="hidden"
                            name="intent"
                            value="undo-discrepancy"
                          />
                          <input type="hidden" name="id" value={record.id} />
                          <button className="danger-button" type="submit">
                            Undo discrepancy
                          </button>
                        </form>
                      </div>

                      {record.status === "resolved" ? (
                        <div className="resolved-banner">
                          Closed {formatDateTime(record.dealtWithAt)}
                        </div>
                      ) : (
                        <div
                          className={`action-grid ${
                            record.officeSeenAt ? "single-action" : ""
                          }`}
                        >
                          {record.officeSeenAt ? (
                            <div className="seen-banner">
                              Seen by office {formatDateTime(record.officeSeenAt)}
                            </div>
                          ) : (
                            <form action="/api/discrepancies" method="post">
                              <input type="hidden" name="intent" value="seen" />
                              <input type="hidden" name="id" value={record.id} />
                              <label className="checkbox-row">
                                <input
                                  name="seenConfirmed"
                                  type="checkbox"
                                  value="yes"
                                  required
                                />
                                Seen by office
                              </label>
                              <label>
                                Seen by
                                <input
                                  name="actor"
                                  placeholder="Office name"
                                  required
                                />
                              </label>
                              <button type="submit">Save seen</button>
                            </form>
                          )}

                          <form action="/api/discrepancies" method="post">
                            <input
                              type="hidden"
                              name="intent"
                              value="stock-update"
                            />
                            <input type="hidden" name="id" value={record.id} />
                            <label>
                              Taken out
                              <input
                                name="quantity"
                                type="number"
                                min="1"
                                step="1"
                                inputMode="numeric"
                                placeholder="Qty"
                                required
                              />
                            </label>
                            <label>
                              Taken out by
                              <input
                                name="actor"
                                placeholder="Warehouse name"
                                required
                              />
                            </label>
                            <label>
                              Stock note
                              <input name="note" placeholder="Reason or location" />
                            </label>
                            <ResolutionFields />
                            <button type="submit">Save stock update</button>
                          </form>
                        </div>
                      )}

                      {record.officeNote || record.stockTakenOutNote ? (
                        <div className="latest-notes">
                          {record.officeNote ? <span>{record.officeNote}</span> : null}
                          {record.stockTakenOutNote ? (
                            <span>{record.stockTakenOutNote}</span>
                          ) : null}
                        </div>
                      ) : null}

                      <ol className="timeline">
                        {(eventsByRecord[record.id] ?? []).map((event) => (
                          <li key={event.id}>
                            <time>{formatDateTime(event.createdAt)}</time>
                            <span>{eventLine(event)}</span>
                          </li>
                        ))}
                      </ol>
                    </article>
                  ))}
                </div>
              </details>
            ))
          )}
        </section>
      </div>
    </main>
</>
  );
}
