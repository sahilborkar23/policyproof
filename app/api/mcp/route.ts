import { handleMcpOptions, handleMcpRequest } from "@/lib/mcp-server";

export async function GET(request: Request) {
  return handleMcpRequest(request);
}

export async function POST(request: Request) {
  return handleMcpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpRequest(request);
}

export function OPTIONS(request: Request) {
  return handleMcpOptions(request);
}
