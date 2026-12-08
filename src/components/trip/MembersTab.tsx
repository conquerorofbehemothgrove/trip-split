
"use client";

import { useState } from "react";
import type { TripMember, JoinRequest } from "@/types";
import { supabase } from "@/lib/supabase";
import { Check, X, LogOut, Shield, Calendar } from "lucide-react";

interface MembersTabProps {
  tripId: string;

  // Trip information passed from the workspace page
  inviteCode: string | null;
  isPublic: boolean;
  tripStartDate: string;
  tripEndDate: string;

  actorName: string;
  isAdmin: boolean;
  isClosed: boolean;
  members: TripMember[];
  joinRequests: JoinRequest[];
  onRefresh: () => Promise<void>;
}

export function MembersTab({
  tripId,
  actorName,
  isAdmin,
  isClosed,
  members,
  joinRequests,
  onRefresh,
}: MembersTabProps) {
  const [upiDrafts, setUpiDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingRequests = joinRequests.filter(
    (r) => r.status === "pending"
  );

  const handleApproveRequest = async (req: JoinRequest) => {
    setBusyId(req.id);

    try {
      const { error: memberError } = await supabase
        .from("trip_members")
        .insert({
          trip_id: tripId,
          user_id: req.user_id,
          display_name: req.display_name,
          upi_id: req.upi_id,
          role: "member",
        });

      if (memberError) throw memberError;

      const { error: requestError } = await supabase
        .from("join_requests")
        .update({ status: "approved" })
        .eq("id", req.id);

      if (requestError) throw requestError;

      await supabase.from("trip_activity").insert({
        trip_id: tripId,
        actor_name: actorName,
        action_text: `approved ${req.display_name} to join the trip`,
      });

      await onRefresh();
    } catch (error) {
      console.error("Failed to approve join request:", error);
      alert("Could not approve this request. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectRequest = async (req: JoinRequest) => {
    setBusyId(req.id);

    try {
      const { error } = await supabase
        .from("join_requests")
        .update({ status: "rejected" })
        .eq("id", req.id);

      if (error) throw error;

      await onRefresh();
    } catch (error) {
      console.error("Failed to reject join request:", error);
      alert("Could not reject this request. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkLeft = async (member: TripMember) => {
    setBusyId(member.id);

    try {
      const { error } = await supabase
        .from("trip_members")
        .update({ left_at: new Date().toISOString() })
        .eq("id", member.id);

      if (error) throw error;

      await supabase.from("trip_activity").insert({
        trip_id: tripId,
        actor_name: actorName,
        action_text: `recorded early departure for ${member.display_name}`,
      });

      await onRefresh();
    } catch (error) {
      console.error("Failed to update member:", error);
      alert("Could not update this member. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateUpi = async (member: TripMember) => {
    const val = (
      upiDrafts[member.id] ?? member.upi_id ?? ""
    ).trim();

    setBusyId(member.id);

    try {
      const { error } = await supabase
        .from("trip_members")
        .update({ upi_id: val || null })
        .eq("id", member.id);

      if (error) throw error;

      await onRefresh();
    } catch (error) {
      console.error("Failed to update UPI ID:", error);
      alert("Could not save the UPI ID. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pending Join Requests */}
      {pendingRequests.length > 0 && (
        <div className="rounded-2xl border border-[#0F766E]/40 bg-[var(--bg-card)] p-5 shadow-sm">
          <h2 className="font-serif-display text-xl text-[#0F766E] dark:text-teal-300">
            Pending Route-Match Join Requests ({pendingRequests.length})
          </h2>

          <p className="text-xs text-[var(--text-secondary)]">
            {isAdmin
              ? "Approve or decline co-travelers who discovered your trip via route matching."
              : "Waiting for the Trip Admin to review these requests."}
          </p>

          <div className="mt-4 space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4"
              >
                <div>
                  <p className="text-sm font-bold">
                    {req.display_name}
                  </p>

                  {req.upi_id && (
                    <p className="font-mono text-xs text-[var(--text-secondary)]">
                      UPI: {req.upi_id}
                    </p>
                  )}

                  {req.message && (
                    <p className="mt-1 text-xs italic text-[var(--text-secondary)]">
                      “{req.message}”
                    </p>
                  )}
                </div>

                {isAdmin && !isClosed && (
                  <div className="flex gap-2">
                    <button
                      disabled={busyId === req.id}
                      onClick={() => handleApproveRequest(req)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b5c56] disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>

                    <button
                      disabled={busyId === req.id}
                      onClick={() => handleRejectRequest(req)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Members Roster */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
        <h2 className="font-serif-display text-xl">
          Trip Members ({members.length})
        </h2>

        <p className="text-xs text-[var(--text-secondary)]">
          Join and exit dates govern which expenses each traveler participates in.
        </p>

        <div className="mt-4 divide-y divide-[var(--border-color)]">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C24130]/15 text-sm font-bold text-[#C24130] dark:text-[#E05A47]">
                  {m.display_name.charAt(0).toUpperCase()}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">
                      {m.display_name}
                    </span>

                    {m.role === "admin" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#C24130]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C24130] dark:text-[#E05A47]">
                        <Shield className="h-2.5 w-2.5" />
                        Admin
                      </span>
                    )}

                    {m.left_at && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        Left {m.left_at.slice(0, 10)}
                      </span>
                    )}
                  </div>

                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Calendar className="h-3 w-3" />
                    <span>
                      Joined {m.joined_at.slice(0, 10)}
                    </span>

                    {m.upi_id && (
                      <span>· UPI: {m.upi_id}</span>
                    )}
                  </div>
                </div>
              </div>

              {!isClosed && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={upiDrafts[m.id] ?? m.upi_id ?? ""}
                    onChange={(e) =>
                      setUpiDrafts((prev) => ({
                        ...prev,
                        [m.id]: e.target.value,
                      }))
                    }
                    placeholder="Set UPI ID"
                    className="w-36 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs outline-none"
                  />

                  <button
                    disabled={busyId === m.id}
                    onClick={() => handleUpdateUpi(m)}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold hover:border-[#0F766E] disabled:opacity-50"
                  >
                    Save UPI
                  </button>

                  {isAdmin && m.role !== "admin" && !m.left_at && (
                    <button
                      disabled={busyId === m.id}
                      onClick={() => handleMarkLeft(m)}
                      title="Mark member as left early"
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
                    >
                      <LogOut className="h-3 w-3" />
                      Mark Left
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
