import React from "react";
import type { Decision } from "@/lib/policy-types";

export function PolicyStatusBadge({
  status,
  version,
}: {
  status: "draft" | "published";
  version?: number;
}) {
  if (status === "published") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-2.5 py-0.5 text-[12px] font-medium text-[#047857]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
        Published{version && version > 0 ? ` · v${version}` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fde68a] bg-[#fffbeb] px-2.5 py-0.5 text-[12px] font-medium text-[#b45309]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
      Draft
    </span>
  );
}

export function DecisionBadge({ decision }: { decision: Decision }) {
  if (decision === "APPROVED") {
    return (
      <span className="inline-flex items-center rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-medium tracking-[0.01em] text-[#047857]">
        Approved
      </span>
    );
  }

  if (decision === "REJECTED") {
    return (
      <span className="inline-flex items-center rounded-md border border-[#fecaca] bg-[#fef2f2] px-2 py-0.5 text-[11px] font-medium tracking-[0.01em] text-[#b91c1c]">
        Rejected
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-md border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium tracking-[0.01em] text-[#b45309]">
      Finance review
    </span>
  );
}
