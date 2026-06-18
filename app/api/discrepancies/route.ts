import {
  createDiscrepancy,
  markSeen,
  recordStockTakenOut,
  undoDiscrepancy,
  undoResolved,
} from "@/db/discrepancies";

export const runtime = "nodejs";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function numberValue(formData: FormData, key: string) {
  return Number(text(formData, key));
}

function checked(formData: FormData, key: string) {
  return formData.get(key) === "yes";
}

function redirectHome(request: Request, params?: Record<string, string>) {
  const url = new URL("/", request.url);
  for (const [key, value] of Object.entries(params ?? {})) {
    url.searchParams.set(key, value);
  }

  return Response.redirect(url, 303);
}

function messageFromError(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const intent = text(formData, "intent") || "create";

  try {
    if (intent === "create") {
      await createDiscrepancy({
        sku: text(formData, "sku"),
        quantity: numberValue(formData, "quantity"),
        discrepancyDate: text(formData, "discrepancyDate"),
        issueType: text(formData, "issueType"),
        reportedBy: text(formData, "reportedBy"),
        warehouseNote: text(formData, "warehouseNote"),
      });
    }

    if (intent === "seen") {
      if (!checked(formData, "seenConfirmed")) {
        throw new Error("Tick seen by office before saving.");
      }

      await markSeen({
        id: numberValue(formData, "id"),
        actor: text(formData, "actor"),
        note: "",
      });
    }

    if (intent === "stock-update") {
      await recordStockTakenOut({
        id: numberValue(formData, "id"),
        quantity: numberValue(formData, "quantity"),
        actor: text(formData, "actor"),
        note: text(formData, "note"),
        resolveNow: checked(formData, "resolveNow"),
        resolvedBy: text(formData, "resolvedBy"),
      });
    }

    if (intent === "undo-discrepancy") {
      await undoDiscrepancy(numberValue(formData, "id"));
    }

    if (intent === "undo-resolved") {
      await undoResolved(numberValue(formData, "id"));
    }

    return redirectHome(request);
  } catch (error) {
    return redirectHome(request, { error: messageFromError(error) });
  }
}
