"use client";

import { use } from "react";
import { JoinTripView } from "../page";

export default function JoinWithCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  return <JoinTripView initialCode={code} />;
}
