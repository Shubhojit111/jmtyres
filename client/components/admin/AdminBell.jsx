"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Bell,
  Check,
  ChevronRight,
  Mail,
  Settings,
} from "lucide-react";
import { api } from "./api";

const READ_KEY = "jm_admin_bell_read_at";
const ARCHIVE_KEY = "jm_admin_bell_archived";

const readNumber = (key) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};

const readList = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

function timeAgo(value) {
  const then = new Date(value).getTime();
  if (!then) return "";
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

const styleFor = (status) => {
  if (status === "failed")
    return { Icon: AlertTriangle, tone: "bg-[#fdecea] text-[#b23a2c]" };
  if (status === "sent")
    return { Icon: Check, tone: "bg-[#e6f3e5] text-[#1f5d38]" };
  return { Icon: Mail, tone: "bg-[#eef1ec] text-[#5b6f60]" };
};

export default function AdminBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState("all");
  const [readAt, setReadAt] = useState(0);
  const [archived, setArchived] = useState([]);
  const boxRef = useRef(null);

  useEffect(() => {
    setReadAt(readNumber(READ_KEY));
    setArchived(readList(ARCHIVE_KEY));
    api("/api/admin/notifications")
      .then((data) => setItems(data.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const visible = useMemo(
    () =>
      items.filter((item) =>
        tab === "archived"
          ? archived.includes(item.id)
          : !archived.includes(item.id),
      ),
    [items, tab, archived],
  );

  const unread = useMemo(
    () =>
      items.filter(
        (item) =>
          !archived.includes(item.id) &&
          new Date(item.createdAt).getTime() > readAt,
      ).length,
    [items, archived, readAt],
  );

  function markAllRead() {
    const now = Date.now();
    setReadAt(now);
    try {
      localStorage.setItem(READ_KEY, String(now));
    } catch {
      /* ignore */
    }
  }

  function toggleArchive(id) {
    setArchived((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem(ARCHIVE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  function markOneRead(item) {
    const at = new Date(item.createdAt).getTime();
    if (at > readAt) {
      setReadAt(at);
      try {
        localStorage.setItem(READ_KEY, String(at));
      } catch {
        /* ignore */
      }
    }
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-[#dbe7d9] bg-white text-[#2b4c37] transition-colors hover:bg-[#f2f7f0]"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <Bell aria-hidden="true" size={17} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e0432f] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[340px] overflow-hidden rounded-2xl border border-[#e2ebe1] bg-white shadow-[0_24px_60px_-18px_rgba(12,30,17,.35)] [animation:jm-pop_.18s_cubic-bezier(.2,.8,.25,1)]">
          <div className="flex items-center justify-between bg-[#f7faf6] px-4 py-3">
            <strong className="text-[15px] font-extrabold tracking-[-.03em] text-[#162d1e]">
              Notifications
            </strong>
            <button
              className="text-[11px] font-bold text-[#2f6b45] underline decoration-dotted underline-offset-2 hover:text-[#1d4a2f]"
              onClick={markAllRead}
              type="button"
            >
              Mark all as read
            </button>
          </div>

          <div className="flex items-center justify-between border-b border-[#eef2ec] px-4 py-2.5">
            <div className="inline-flex items-center gap-1.5">
              <button
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors ${
                  tab === "all"
                    ? "bg-[#163d28] text-white"
                    : "bg-[#eef2ec] text-[#4c6454] hover:bg-[#e4ebe3]"
                }`}
                onClick={() => setTab("all")}
                type="button"
              >
                All
                <span
                  className={`grid h-[16px] min-w-[16px] place-items-center rounded-full px-1 text-[9px] ${
                    tab === "all"
                      ? "bg-white text-[#163d28]"
                      : "bg-white text-[#4c6454]"
                  }`}
                >
                  {items.filter((item) => !archived.includes(item.id)).length}
                </span>
              </button>
              <button
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors ${
                  tab === "archived"
                    ? "bg-[#163d28] text-white"
                    : "bg-[#eef2ec] text-[#4c6454] hover:bg-[#e4ebe3]"
                }`}
                onClick={() => setTab("archived")}
                type="button"
              >
                Archived
              </button>
            </div>
            <Link
              aria-label="Notification log settings"
              className="grid h-7 w-7 place-items-center rounded-full text-[#6b7d70] transition-colors hover:bg-[#eef3ec] hover:text-[#153c28]"
              href="/admin/notifications"
              onClick={() => setOpen(false)}
            >
              <Settings aria-hidden="true" size={15} />
            </Link>
          </div>

          <div className="max-h-[min(72vh,640px)] overflow-y-auto">
            {visible.map((item) => {
              const { Icon, tone } = styleFor(item.status);
              const isUnread =
                !archived.includes(item.id) &&
                new Date(item.createdAt).getTime() > readAt;
              const body = (
                <>
                  <span className="relative shrink-0">
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-full ${tone}`}
                    >
                      <Icon aria-hidden="true" size={16} />
                    </span>
                    {isUnread && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#e0432f] ring-2 ring-white" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong
                      className={`block truncate text-[12.5px] ${
                        isUnread
                          ? "font-extrabold text-[#162d1e]"
                          : "font-bold text-[#3a4d40]"
                      }`}
                    >
                      {item.subject || "Notification"}
                    </strong>
                    <small className="mt-0.5 block text-[10.5px] text-[#7a8b7f]">
                      {timeAgo(item.createdAt)}
                      {item.channel ? ` • ${item.channel}` : ""}
                    </small>
                  </span>
                </>
              );
              return (
                <div
                  className="group relative flex items-center gap-3 border-b border-[#f1f5f0] px-4 py-3 transition-colors last:border-b-0 hover:bg-[#f8fbf7]"
                  key={item.id}
                >
                  {item.link ? (
                    <a
                      className="flex min-w-0 flex-1 items-center gap-3"
                      href={item.link}
                      onClick={() => markOneRead(item)}
                    >
                      {body}
                    </a>
                  ) : (
                    <button
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      onClick={() => markOneRead(item)}
                      type="button"
                    >
                      {body}
                    </button>
                  )}
                  <button
                    aria-label={
                      archived.includes(item.id) ? "Unarchive" : "Archive"
                    }
                    className="hidden h-7 w-7 shrink-0 place-items-center rounded-full text-[#8a9a8e] transition-colors hover:bg-[#eef3ec] hover:text-[#153c28] group-hover:grid"
                    onClick={() => toggleArchive(item.id)}
                    type="button"
                  >
                    {archived.includes(item.id) ? (
                      <ArchiveRestore aria-hidden="true" size={14} />
                    ) : (
                      <Archive aria-hidden="true" size={14} />
                    )}
                  </button>
                  <ChevronRight
                    aria-hidden="true"
                    className="shrink-0 text-[#b3c0b5] group-hover:hidden"
                    size={16}
                  />
                </div>
              );
            })}
            {!visible.length && (
              <p className="px-4 py-10 text-center text-[12px] text-[#7a8b7f]">
                {tab === "archived"
                  ? "No archived notifications."
                  : "You are all caught up."}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
