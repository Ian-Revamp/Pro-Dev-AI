"use client";

import {
  Bot,
  CornerDownLeft,
  Lock,
  MessageSquareText,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/components/auth-provider";
import { ModeBadge } from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { LiveChip } from "@/components/live-chip";
import { PageHeader } from "@/components/page-header";
import { ListSkeleton, Skeleton } from "@/components/skeleton";
import { useToast } from "@/components/toast";
import { api, fetcher } from "@/lib/api";
import {
  dayKey,
  formatDayHeading,
  formatPhone,
  formatThreadTime,
  formatTime,
  initials,
} from "@/lib/format";
import type {
  Message,
  ThreadDetailResponse,
  ThreadListItem,
  ThreadsResponse,
} from "@/lib/types";
import { useLive } from "@/lib/use-live";

export default function TextsPage() {
  const { session } = useAuth();
  const timezone = session?.contractor.timezone ?? "America/New_York";
  const toast = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [changingMode, setChangingMode] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const {
    data: threadsData,
    error: threadsError,
    isLoading: threadsLoading,
    mutate: mutateThreads,
  } = useSWR<ThreadsResponse>("/api/texts", fetcher);

  const {
    data: thread,
    error: threadError,
    isLoading: threadLoading,
    mutate: mutateThread,
  } = useSWR<ThreadDetailResponse>(
    selectedId ? `/api/texts/${selectedId}` : null,
    fetcher,
  );

  const threads = threadsData?.conversations ?? [];

  useEffect(() => {
    if (!threads.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !threads.some((thread) => thread.id === selectedId)) {
      setSelectedId(threads[0].id);
    }
  }, [threads, selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [thread?.messages.length, selectedId]);

  useLive((event) => {
    void mutateThreads();
    void mutateThread();
    if (event.conversationId) {
      setFlashId(event.conversationId);
      window.setTimeout(() => setFlashId(null), 4000);
    }
  });

  const mode = thread?.conversation.mode;

  const setMode = async (action: "takeover" | "handback") => {
    if (!selectedId) return;
    setChangingMode(true);
    try {
      await api(`/api/texts/${selectedId}/${action}`, { method: "POST" });
      toast(
        action === "takeover"
          ? "You are handling this thread. The AI is paused."
          : "Handed back to the AI.",
      );
      void mutateThreads();
      void mutateThread();
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Could not change the mode.",
        "error",
      );
    } finally {
      setChangingMode(false);
    }
  };

  const sendReply = async () => {
    const body = reply.trim();
    if (!body || !selectedId || sending) return;
    setSending(true);
    try {
      await api(`/api/texts/${selectedId}/reply`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setReply("");
      void mutateThreads();
      void mutateThread();
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Could not send the reply.",
        "error",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Texts"
        description="Homeowner texts, answered by the AI or by your team."
        actions={<LiveChip />}
      />

      <div className="grid grid-cols-[minmax(320px,360px)_1fr] items-start gap-5">
        <section className="flex h-[calc(100vh-170px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-line/80 px-4 py-3">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              {threads.length} {threads.length === 1 ? "thread" : "threads"}
            </p>
            <p className="text-[11px] text-muted/70">Most recent</p>
          </div>

          <div className="flex-1 overflow-y-auto scroll-slim">
            {threadsLoading ? (
              <ListSkeleton rows={5} />
            ) : threadsError ? (
              <EmptyState
                icon={MessageSquareText}
                title="Could not load texts"
                description="Check the API connection and try again."
              />
            ) : threads.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="No texts yet"
                description="When a homeowner texts, the thread shows up here."
              />
            ) : (
              <div className="divide-y divide-line/60">
                {threads.map((item) => (
                  <ThreadRow
                    key={item.id}
                    thread={item}
                    timezone={timezone}
                    selected={selectedId === item.id}
                    flash={flashId === item.id}
                    onSelect={() => setSelectedId(item.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="flex h-[calc(100vh-170px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {threadLoading && selectedId ? (
            <ThreadSkeleton />
          ) : threadError ? (
            <EmptyState
              icon={MessageSquareText}
              title="Could not load this thread"
              description="Pick another thread from the list."
            />
          ) : !thread ? (
            <EmptyState
              icon={MessageSquareText}
              title="Select a text thread"
              description="Pick a conversation on the left to read it and take over if needed."
            />
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-line/80 px-6 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white">
                    {initials(thread.conversation.customerName)}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-[15px] font-semibold text-ink">
                        {thread.conversation.customerName ?? "Unknown customer"}
                      </h2>
                      <ModeBadge mode={thread.conversation.mode} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {formatPhone(thread.conversation.customerPhone)}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-muted">
                  Last message{" "}
                  {formatThreadTime(thread.conversation.lastMessageAt, timezone)}
                </p>
              </div>

              <div
                className={`flex items-center justify-between border-b px-6 py-3 ${
                  thread.conversation.mode === "ai"
                    ? "border-steel-line bg-steel-soft/60"
                    : "border-amber/25 bg-amber-soft/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full ${
                      thread.conversation.mode === "ai"
                        ? "bg-navy text-white"
                        : "bg-amber text-navy"
                    }`}
                  >
                    {thread.conversation.mode === "ai" ? (
                      <Bot size={14} />
                    ) : (
                      <UserRound size={14} />
                    )}
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-ink">
                      {thread.conversation.mode === "ai"
                        ? "The AI is replying automatically"
                        : "You are in control of this thread"}
                    </p>
                    <p className="text-[10.5px] text-muted">
                      {thread.conversation.mode === "ai"
                        ? "Take over to reply yourself. The AI stops when you do."
                        : `${thread.conversation.takenOverByName ?? "Staff"} is replying. The AI is paused here.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={changingMode}
                  onClick={() =>
                    setMode(
                      thread.conversation.mode === "ai"
                        ? "takeover"
                        : "handback",
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition-colors disabled:opacity-50 ${
                    thread.conversation.mode === "ai"
                      ? "bg-navy text-white hover:bg-navy-soft"
                      : "border border-amber/40 bg-surface text-amber-deep hover:bg-amber-soft"
                  }`}
                >
                  {thread.conversation.mode === "ai" ? (
                    <>
                      <UserRound size={12} /> Take over
                    </>
                  ) : (
                    <>
                      <Sparkles size={12} /> Hand back to AI
                    </>
                  )}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto scroll-slim bg-paper/40 px-6 py-5">
                <MessageList
                  messages={thread.messages}
                  timezone={timezone}
                  staffName={thread.conversation.takenOverByName}
                />
                <div ref={bottomRef} />
              </div>

              {thread.conversation.mode === "staff" ? (
                <div className="border-t border-line/80 bg-surface px-5 py-3.5">
                  <div className="flex items-end gap-2.5">
                    <textarea
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void sendReply();
                        }
                      }}
                      rows={2}
                      placeholder={`Reply as ${session?.user.name ?? "staff"}...`}
                      className="max-h-[120px] min-h-[46px] flex-1 resize-none rounded-xl border border-line bg-paper/50 px-3.5 py-2.5 text-[13px] leading-5 text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-steel/40 focus:bg-surface"
                    />
                    <button
                      type="button"
                      onClick={() => void sendReply()}
                      disabled={!reply.trim() || sending}
                      className="inline-flex h-[46px] items-center gap-1.5 rounded-xl bg-navy px-4 text-[12px] font-semibold text-white transition-colors hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {sending ? "Sending" : "Send"}
                      <Send size={13} />
                    </button>
                  </div>
                  <p className="mt-1.5 flex items-center gap-1 text-[10px] text-muted/70">
                    <CornerDownLeft size={10} /> Enter to send. Shift + Enter
                    for a new line.
                  </p>
                </div>
              ) : (
                <div className="border-t border-line/80 bg-surface px-5 py-4">
                  <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-line bg-paper/50 px-4 py-3 text-[12px] text-muted">
                    <Lock size={14} className="text-muted/70" />
                    The AI is handling this thread. Take over to type a reply
                    yourself.
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function ThreadRow({
  thread,
  timezone,
  selected,
  flash,
  onSelect,
}: {
  thread: ThreadListItem;
  timezone: string;
  selected: boolean;
  flash: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-start gap-3 border-l-2 px-4 py-3.5 text-left transition-colors ${
        flash
          ? "animate-flash-in border-l-amber"
          : selected
            ? "border-l-amber bg-selected"
            : "border-l-transparent hover:bg-paper/60"
      }`}
    >
      <span
        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
          thread.mode === "staff"
            ? "bg-amber text-navy"
            : "bg-steel-soft text-steel"
        }`}
      >
        {initials(thread.customerName)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-[13px] font-semibold text-ink">
            {thread.customerName ?? formatPhone(thread.customerPhone)}
          </span>
          <ModeBadge mode={thread.mode} />
          <span className="ml-auto shrink-0 text-[10.5px] text-muted/80">
            {formatThreadTime(thread.lastMessageAt, timezone)}
          </span>
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-muted">
          {thread.lastMessage
            ? `${
                thread.lastMessage.sender === "customer"
                  ? ""
                  : thread.lastMessage.sender === "ai"
                    ? "AI: "
                    : "You: "
              }${thread.lastMessage.body}`
            : "No messages yet."}
        </span>
      </span>
    </button>
  );
}

function MessageList({
  messages,
  timezone,
  staffName,
}: {
  messages: Message[];
  timezone: string;
  staffName: string | null;
}) {
  if (!messages.length) {
    return (
      <p className="py-10 text-center text-[12.5px] text-muted">
        No messages in this thread yet.
      </p>
    );
  }

  let lastDay = "";

  return (
    <div className="space-y-2.5">
      {messages.map((message) => {
        const key = dayKey(message.sentAt, timezone);
        const showDay = key !== lastDay;
        lastDay = key;
        const fromCustomer = message.sender === "customer";
        const fromAi = message.sender === "ai";
        return (
          <div key={message.id}>
            {showDay ? (
              <div className="mb-3 mt-1 flex items-center gap-3">
                <span className="h-px flex-1 bg-line/70" />
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted/70">
                  {formatDayHeading(message.sentAt, timezone)}
                </span>
                <span className="h-px flex-1 bg-line/70" />
              </div>
            ) : null}
            <div
              className={`flex ${fromCustomer ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`max-w-[74%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.55] animate-bubble-in ${
                  fromCustomer
                    ? "rounded-bl-md border border-line bg-surface text-ink"
                    : fromAi
                      ? "rounded-br-md bg-navy text-white/95 dark:bg-[#1B2E4B]"
                      : "rounded-br-md bg-amber text-navy"
                }`}
              >
                <div
                  className={`mb-1 flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] ${
                    fromCustomer
                      ? "text-muted"
                      : fromAi
                        ? "text-amber"
                        : "text-navy/60"
                  }`}
                >
                  {fromCustomer ? "Customer" : fromAi ? "AI" : `Staff · ${staffName ?? "You"}`}
                  <span
                    className={`font-normal normal-case tracking-normal ${
                      fromCustomer
                        ? "text-muted/70"
                        : fromAi
                          ? "text-white/40"
                          : "text-navy/50"
                    }`}
                  >
                    {formatTime(message.sentAt, timezone)}
                  </span>
                </div>
                {message.body}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-line/80 px-6 py-4">
        <Skeleton className="h-9 w-9 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <div className="flex-1 space-y-3 bg-paper/40 px-6 py-6">
        <Skeleton className="h-12 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-14 w-3/5 rounded-2xl" />
        <Skeleton className="h-12 w-1/2 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
      </div>
    </div>
  );
}
