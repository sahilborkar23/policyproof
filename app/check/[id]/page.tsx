import { Suspense } from "react";
import { EmployeeClaimChecker } from "@/components/EmployeeClaimChecker";

async function CheckPolicyContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EmployeeClaimChecker initialPolicyId={id} />;
}

export default function CheckPolicyByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fafaf9] text-[14px] text-[#64748b]">
          Loading expense checker…
        </div>
      }
    >
      <CheckPolicyContent params={params} />
    </Suspense>
  );
}
