"use client";

import {
  ArrowUpRight,
  CalendarCheck2,
  CalendarX2,
  Clock3,
  MapPin,
  MessageSquareText,
  Phone,
  PhoneCall,
  StickyNote,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { LiveChip } from "@/components/live-chip";
import { PageHeader } from "@/components/page-header";
import { ListSkeleton } from "@/components/skeleton";
import { fetcher } from "@/lib/api";
import {
  formatDateTime,
  formatDayHeading,
  formatPhone,
  formatTime,
} from "@/lib/format";
import type { Booking, BookingsResponse } from "@/lib/types";
import { useLive } from "@/lib/use-live";

const STATUS_STYLE = {
  booked: "bg-amber-soft text-amber-deep",
  confirmed: "bg-success-soft text-success",
  cancelled: "bg-chip text-muted",
};

const STATUS_LABEL = {
  booked: "Booked",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

export default function BookingsPage() {
  const { session } = useAuth();
  const timezone = session?.contractor.timezone ?? "America/New_York";
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, error, isLoading, mutate } = useSWR<BookingsResponse>(
    "/api/bookings",
    fetcher,
  );

  const bookings = data?.bookings ?? [];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bookingParam = params.get("booking");
    if (bookingParam) setSelectedId(bookingParam);
  }, []);

  useEffect(() => {
    if (!bookings.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !bookings.some((booking) => booking.id === selectedId)) {
      setSelectedId(bookings[0].id);
    }
  }, [bookings, selectedId]);

  useLive(() => {
    void mutate();
  });

  const groups = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const booking of bookings) {
      const key = formatDayHeading(booking.slotStart, timezone);
      const list = map.get(key) ?? [];
      list.push(booking);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [bookings, timezone]);

  const selected = bookings.find((booking) => booking.id === selectedId);

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Jobs the AI booked from calls and texts."
        actions={<LiveChip />}
      />

      <div className="grid grid-cols-[minmax(320px,360px)_1fr] items-start gap-5">
        <section className="flex h-[calc(100vh-170px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-line/80 px-4 py-3">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              {bookings.length} {bookings.length === 1 ? "job" : "jobs"}
            </p>
            <p className="text-[11px] text-muted/70">Next 7 days</p>
          </div>

          <div className="flex-1 overflow-y-auto scroll-slim">
            {isLoading ? (
              <ListSkeleton rows={5} />
            ) : error ? (
              <EmptyState
                icon={CalendarX2}
                title="Could not load bookings"
                description="Check the API connection and try again."
              />
            ) : bookings.length === 0 ? (
              <EmptyState
                icon={CalendarX2}
                title="No bookings yet"
                description="Jobs booked by the AI from calls or texts will show up here."
              />
            ) : (
              groups.map(([day, items]) => (
                <div key={day}>
                  <div className="sticky top-0 z-10 border-b border-line/60 bg-surface/95 px-4 py-2 backdrop-blur">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted/80">
                      {day}
                    </p>
                  </div>
                  <div className="divide-y divide-line/60">
                    {items.map((booking) => {
                      const selectedRow = selectedId === booking.id;
                      return (
                        <button
                          key={booking.id}
                          type="button"
                          onClick={() => setSelectedId(booking.id)}
                          className={`flex w-full items-start gap-3 border-l-2 px-4 py-3.5 text-left transition-colors ${
                            selectedRow
                              ? "border-l-amber bg-selected"
                              : "border-l-transparent hover:bg-paper/60"
                          }`}
                        >
                          <span className="mt-0.5 w-[58px] shrink-0 rounded-md bg-paper px-1.5 py-1 text-center text-[10.5px] font-semibold tabular text-ink">
                            {formatTime(booking.slotStart, timezone)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-ink">
                              {booking.jobType}
                            </span>
                            <span className="mt-0.5 block truncate text-[12px] text-muted">
                              {booking.customerName}
                            </span>
                            <span className="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted/80">
                              {booking.source === "call" ? (
                                <PhoneCall size={10} />
                              ) : (
                                <MessageSquareText size={10} />
                              )}
                              {booking.source === "call" ? "From a call" : "From a text"}
                              {booking.address ? (
                                <>
                                  <span className="text-line">·</span>
                                  <span className="truncate">
                                    {booking.address}
                                  </span>
                                </>
                              ) : null}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="flex h-[calc(100vh-170px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {selected ? (
            <BookingDetail booking={selected} timezone={timezone} />
          ) : (
            <EmptyState
              icon={CalendarCheck2}
              title="Select a booking"
              description="Pick a job on the left to see the customer, address and source."
            />
          )}
        </section>
      </div>
    </>
  );
}

function BookingDetail({
  booking,
  timezone,
}: {
  booking: Booking;
  timezone: string;
}) {
  return (
    <>
      <div className="border-b border-line/80 px-6 py-5">
        <div className="flex items-start justify-between">
          <div>
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] ${STATUS_STYLE[booking.status]}`}
            >
              {STATUS_LABEL[booking.status]}
            </span>
            <h2 className="mt-2.5 text-[21px] font-semibold tracking-[-0.01em] text-ink">
              {booking.jobType}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-muted">
              <Clock3 size={12} />
              {formatDateTime(booking.slotStart, timezone)} to{" "}
              {formatTime(booking.slotEnd, timezone)}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success-soft text-success">
            <CalendarCheck2 size={21} />
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto scroll-slim px-6 py-5">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
            Customer
          </p>
          <div className="mt-2 rounded-xl border border-line bg-paper/50 px-4 py-3.5">
            <p className="text-[14px] font-semibold text-ink">
              {booking.customerName}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
              <Phone size={11} /> {formatPhone(booking.phone)}
            </p>
            {booking.address ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                <MapPin size={11} /> {booking.address}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-line px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
              Source
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
              {booking.source === "call" ? (
                <>
                  <PhoneCall size={13} className="text-amber-deep" /> Phone call
                </>
              ) : (
                <>
                  <MessageSquareText size={13} className="text-amber-deep" />{" "}
                  Text message
                </>
              )}
            </p>
          </div>
          <div className="rounded-xl border border-line px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
              Booked
            </p>
            <p className="mt-1.5 text-[12.5px] font-medium text-ink">
              {formatDayHeading(booking.createdAt, timezone)}
            </p>
          </div>
        </div>

        <div>
          <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
            <StickyNote size={11} /> Notes
          </p>
          <p className="mt-2 rounded-xl border border-line bg-surface px-4 py-3 text-[12.5px] leading-6 text-ink">
            {booking.notes || "No notes on this booking."}
          </p>
        </div>

        <div className="flex gap-2">
          {booking.callId ? (
            <Link
              href={`/calls?call=${booking.callId}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[11.5px] font-semibold text-ink transition-colors hover:border-steel/40 hover:bg-paper"
            >
              Open the call <ArrowUpRight size={12} />
            </Link>
          ) : null}
          {booking.conversationId ? (
            <Link
              href="/texts"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[11.5px] font-semibold text-ink transition-colors hover:border-steel/40 hover:bg-paper"
            >
              Open the text thread <ArrowUpRight size={12} />
            </Link>
          ) : null}
        </div>
      </div>
    </>
  );
}
