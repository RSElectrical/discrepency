"use client";

import { useState } from "react";

export function ResolutionFields() {
  const [resolveNow, setResolveNow] = useState(false);

  return (
    <div className="resolution-fields">
      <label className="checkbox-row">
        <input
          name="resolveNow"
          type="checkbox"
          value="yes"
          checked={resolveNow}
          onChange={(event) => setResolveNow(event.target.checked)}
        />
        Resolved
      </label>
      <label>
        Resolved by
        <input
          name="resolvedBy"
          placeholder="Office name"
          required={resolveNow}
        />
      </label>
    </div>
  );
}
