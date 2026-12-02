import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import {
  getDepartmentLocations,
  LOCATION_GROUPS,
} from "@/lib/constants";

export const runtime = "nodejs";

// Returns the locations the current user can view/manage based on their department.
export async function GET(req: Request) {
  const me = await getRequestUser(req);
  if (!me) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const locations = getDepartmentLocations(me.department.code);

  // Build groups for UI
  const groups = LOCATION_GROUPS.map((g) => ({
    label: g.label,
    type: g.type,
    items: g.items.filter((i) => locations.includes(i)),
  })).filter((g) => g.items.length > 0);

  return NextResponse.json({ locations, groups });
}
