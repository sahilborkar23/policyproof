import { Suspense } from "react";
import { PolicyEditor } from "@/components/PolicyEditor";

async function FinancePolicyContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PolicyEditor policyId={id} />;
}

export default function FinancePolicyEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fafaf9] text-[14px] text-[#64748b]">
          Loading policy editor…
        </div>
      }
    >
      <FinancePolicyContent params={params} />
    </Suspense>
  );
}
