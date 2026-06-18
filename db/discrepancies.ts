export type DiscrepancyStatus =
  | "logged"
  | "seen"
  | "stock_adjusted"
  | "resolved";

export type StockDiscrepancy = {
  id: number;
  sku: string;
  quantity: number;
  discrepancyDate: string;
  issueType: string;
  reportedBy: string;
  warehouseNote: string;
  officeNote: string;
  status: DiscrepancyStatus;
  officeSeenAt: string | null;
  dealtWithAt: string | null;
  stockTakenOutQuantity: number;
  stockTakenOutAt: string | null;
  stockTakenOutBy: string;
  stockTakenOutNote: string;
  createdAt: string;
  updatedAt: string;
};

export type DiscrepancyEvent = {
  id: number;
  discrepancyId: number;
  eventType: string;
  actor: string;
  quantity: number | null;
  note: string;
  createdAt: string;
};

export type DashboardData = {
  records: StockDiscrepancy[];
  eventsByRecord: Record<number, DiscrepancyEvent[]>;
};

type NewDiscrepancy = {
  sku: string;
  quantity: number;
  discrepancyDate: string;
  issueType: string;
  reportedBy: string;
  warehouseNote: string;
};

type StockTakenOut = {
  id: number;
  quantity: number;
  actor: string;
  note: string;
  resolveNow: boolean;
  resolvedBy: string;
};

type OfficeUpdate = {
  id: number;
  actor: string;
  note: string;
};

type StoredState = {
  records: StockDiscrepancy[];
  events: DiscrepancyEvent[];
  nextRecordId: number;
  nextEventId: number;
};

const STORE_NAME = "stock-discrepancy-log";
const STATE_KEY = "discrepancies";
const LOCAL_DATA_DIR = ".data";
const LOCAL_STATE_FILE = "stock-discrepancies.json";

let stateLock: Promise<unknown> = Promise.resolve();

function emptyState(): StoredState {
  return {
    records: [],
    events: [],
    nextRecordId: 1,
    nextEventId: 1,
  };
}

function hasEnv(name: string) {
  return typeof process !== "undefined" && Boolean(process.env?.[name]);
}

function shouldUseNetlifyBlobs() {
  return (
    hasEnv("NETLIFY") ||
    hasEnv("NETLIFY_DEV") ||
    hasEnv("NETLIFY_BLOBS_CONTEXT") ||
    hasEnv("SITE_ID")
  );
}

async function getBlobStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: STORE_NAME, consistency: "strong" });
}

async function localStatePath() {
  const path = await import("node:path");
  return path.join(process.cwd(), LOCAL_DATA_DIR, LOCAL_STATE_FILE);
}

function normalizeState(value: unknown): StoredState {
  if (!value || typeof value !== "object") {
    return emptyState();
  }

  const state = value as Partial<StoredState>;
  const records = Array.isArray(state.records) ? state.records : [];
  const events = Array.isArray(state.events) ? state.events : [];
  const maxRecordId = records.reduce(
    (max, record) => Math.max(max, Number(record.id) || 0),
    0
  );
  const maxEventId = events.reduce(
    (max, event) => Math.max(max, Number(event.id) || 0),
    0
  );

  return {
    records,
    events,
    nextRecordId: Math.max(Number(state.nextRecordId) || 1, maxRecordId + 1),
    nextEventId: Math.max(Number(state.nextEventId) || 1, maxEventId + 1),
  };
}

async function readLocalState(): Promise<StoredState> {
  const { readFile } = await import("node:fs/promises");

  try {
    const contents = await readFile(await localStatePath(), "utf8");
    return normalizeState(JSON.parse(contents));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return emptyState();
    }

    throw error;
  }
}

async function writeLocalState(state: StoredState) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const dataDir = path.join(process.cwd(), LOCAL_DATA_DIR);

  await mkdir(dataDir, { recursive: true });
  await writeFile(
    await localStatePath(),
    `${JSON.stringify(state, null, 2)}\n`,
    "utf8"
  );
}

async function readState(): Promise<StoredState> {
  if (shouldUseNetlifyBlobs()) {
    const store = await getBlobStore();
    const state = await store.get(STATE_KEY, {
      consistency: "strong",
      type: "json",
    });

    return normalizeState(state);
  }

  return readLocalState();
}

async function writeState(state: StoredState) {
  if (shouldUseNetlifyBlobs()) {
    const store = await getBlobStore();
    await store.setJSON(STATE_KEY, state);
    return;
  }

  await writeLocalState(state);
}

async function mutateState<T>(work: (state: StoredState) => T | Promise<T>) {
  const next = stateLock.then(async () => {
    const state = await readState();
    const result = await work(state);
    await writeState(state);
    return result;
  });

  stateLock = next.catch(() => undefined);
  return next;
}

function nowIso() {
  return new Date().toISOString();
}

function todayUkDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function cleanText(value: string, fallback = "") {
  const trimmed = value.trim();
  return trimmed || fallback;
}

function requiredText(value: string, label: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${label} is required.`);
  }

  return trimmed;
}

function normalizeSku(value: string) {
  return cleanText(value).toUpperCase();
}

function normalizeDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayUkDate();
}

function normalizeQuantity(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  return Math.floor(value);
}

function addEvent(
  state: StoredState,
  discrepancyId: number,
  eventType: string,
  actor: string,
  quantity: number | null,
  note: string
) {
  state.events.push({
    id: state.nextEventId,
    discrepancyId,
    eventType,
    actor: cleanText(actor),
    quantity,
    note: cleanText(note),
    createdAt: nowIso(),
  });
  state.nextEventId += 1;
}

function findRecord(state: StoredState, id: number) {
  const record = state.records.find((item) => item.id === id);
  if (!record) {
    throw new Error("Discrepancy not found.");
  }

  return record;
}

function sortRecords(records: StockDiscrepancy[]) {
  return [...records]
    .sort(
      (left, right) =>
        right.discrepancyDate.localeCompare(left.discrepancyDate) ||
        right.id - left.id
    )
    .slice(0, 250);
}

function sortEvents(events: DiscrepancyEvent[]) {
  return [...events]
    .sort(
      (left, right) =>
        right.createdAt.localeCompare(left.createdAt) || right.id - left.id
    )
    .slice(0, 1000);
}

export async function getDashboardData(): Promise<DashboardData> {
  const state = await readState();
  const eventsByRecord: Record<number, DiscrepancyEvent[]> = {};

  for (const event of sortEvents(state.events)) {
    eventsByRecord[event.discrepancyId] ??= [];
    eventsByRecord[event.discrepancyId].push({ ...event });
  }

  return {
    records: sortRecords(state.records).map((record) => ({ ...record })),
    eventsByRecord,
  };
}

export async function createDiscrepancy(input: NewDiscrepancy) {
  await mutateState((state) => {
    const sku = normalizeSku(input.sku);
    if (!sku) {
      throw new Error("SKU is required.");
    }

    const quantity = normalizeQuantity(input.quantity);
    const issueType = cleanText(input.issueType, "Stock count mismatch");
    const reportedBy = requiredText(input.reportedBy, "Logged by");
    const warehouseNote = cleanText(input.warehouseNote);
    const timestamp = nowIso();
    const id = state.nextRecordId;

    state.nextRecordId += 1;
    state.records.push({
      id,
      sku,
      quantity,
      discrepancyDate: normalizeDate(input.discrepancyDate),
      issueType,
      reportedBy,
      warehouseNote,
      officeNote: "",
      status: "logged",
      officeSeenAt: null,
      dealtWithAt: null,
      stockTakenOutQuantity: 0,
      stockTakenOutAt: null,
      stockTakenOutBy: "",
      stockTakenOutNote: "",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    addEvent(state, id, "Logged", reportedBy, quantity, warehouseNote || issueType);
  });
}

export async function markSeen(input: OfficeUpdate) {
  await mutateState((state) => {
    const timestamp = nowIso();
    const actor = requiredText(input.actor, "Seen by");
    const note = cleanText(input.note);
    const record = findRecord(state, input.id);

    record.officeSeenAt ??= timestamp;
    record.officeNote = note || record.officeNote;
    record.status = record.status === "logged" ? "seen" : record.status;
    record.updatedAt = timestamp;

    addEvent(state, input.id, "Office seen", actor, null, note);
  });
}

export async function recordStockTakenOut(input: StockTakenOut) {
  await mutateState((state) => {
    const quantity = normalizeQuantity(input.quantity);
    const actor = requiredText(input.actor, "Taken out by");
    const resolvedBy = input.resolveNow
      ? requiredText(input.resolvedBy, "Resolved by")
      : "";
    const note = cleanText(input.note);
    const timestamp = nowIso();
    const record = findRecord(state, input.id);

    record.stockTakenOutQuantity += quantity;
    record.stockTakenOutAt = timestamp;
    record.stockTakenOutBy = actor;
    record.stockTakenOutNote = note || record.stockTakenOutNote;
    record.dealtWithAt = input.resolveNow ? timestamp : record.dealtWithAt;
    record.status = input.resolveNow ? "resolved" : "stock_adjusted";
    record.updatedAt = timestamp;

    addEvent(state, input.id, "Stock taken out", actor, quantity, note);

    if (input.resolveNow) {
      addEvent(state, input.id, "Resolved", resolvedBy, null, "");
    }
  });
}

export async function markResolved(input: OfficeUpdate) {
  await mutateState((state) => {
    const timestamp = nowIso();
    const actor = requiredText(input.actor, "Resolved by");
    const note = cleanText(input.note);
    const record = findRecord(state, input.id);

    record.dealtWithAt = timestamp;
    record.officeSeenAt ??= timestamp;
    record.officeNote = note || record.officeNote;
    record.status = "resolved";
    record.updatedAt = timestamp;

    addEvent(state, input.id, "Resolved", actor, null, note);
  });
}

export async function undoDiscrepancy(id: number) {
  await mutateState((state) => {
    state.records = state.records.filter((record) => record.id !== id);
    state.events = state.events.filter((event) => event.discrepancyId !== id);
  });
}

export async function undoResolved(id: number) {
  await mutateState((state) => {
    const timestamp = nowIso();
    const record = findRecord(state, id);

    if (record.status !== "resolved") {
      return;
    }

    record.dealtWithAt = null;
    record.status =
      record.stockTakenOutQuantity > 0
        ? "stock_adjusted"
        : record.officeSeenAt
          ? "seen"
          : "logged";
    record.updatedAt = timestamp;

    addEvent(state, id, "Resolution undone", "Office", null, "");
  });
}
