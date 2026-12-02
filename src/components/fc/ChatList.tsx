import { Link } from "@tanstack/react-router";
import { MessageIcon } from "./icons";
import { EmptyState, F, card } from "./ui";
import { chatUnreadCount, filterBlockedChats } from "@/lib/fc/chat";
import { isUnder16, useDemo } from "@/lib/fc/store";

export function ChatList() {
  const s = useDemo();
  const under16 = isUnder16(s.dob);
  const chats = filterBlockedChats(s.chats, s.social.blockedIds);
  if (under16) return (
    <EmptyState title="Messages unlock at 16" message="Friend and group chats stay locked under 16. Tracking and 4Core Coach are still here for you." />
  );
  if (!s.messagingEnabled) return (
    <EmptyState title="Messaging is off" message="Turn it back on in Settings to read and send friend or group messages." action={<Link to="/profile" search={{ view: "settings" }} className="fc-btn">Open Settings</Link>} />
  );
  return (
    <section style={card} aria-labelledby="messages-title">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div><h3 id="messages-title" style={{ ...F.title, fontSize: 20, margin: 0 }}>Messages</h3><p style={{ ...F.sub, margin: "4px 0 0" }}>Demo chats with friends and your groups.</p></div>
        <MessageIcon size={24} color="var(--fc-accent-text)" />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {chats.map((thread) => {
          const unread = chatUnreadCount(thread);
          const last = thread.messages[thread.messages.length - 1];
          return (
            <Link key={thread.id} to="/chat/$chatId" params={{ chatId: thread.id }} className="fc-row-btn" style={{ borderRadius: 12, padding: 12, background: "var(--fc-surface-2)", textDecoration: "none", color: "var(--fc-text)" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <span style={{ width: 44, height: 44, borderRadius: 999, flexShrink: 0, background: thread.kind === "group" ? "#5802ae" : "var(--fc-surface)", color: thread.kind === "group" ? "#ffffff" : "var(--fc-text)", display: "inline-flex", alignItems: "center", justifyContent: "center", ...F.data, fontWeight: 700 }}>{thread.initials}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 16 }}>{thread.title}</span>
                  <span style={{ ...F.sub, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "42vw" }}>{last ? `${last.senderId === "self" ? "You: " : ""}${last.text}` : "Start the chat"}</span>
                </span>
              </span>
              {unread > 0 ? <span aria-label={`${unread} unread messages`} style={{ minWidth: 26, height: 26, padding: "0 7px", borderRadius: 999, background: "#5802ae", color: "#ffffff", display: "inline-flex", alignItems: "center", justifyContent: "center", ...F.data, fontWeight: 700 }}>{unread > 9 ? "9+" : unread}</span> : <span aria-hidden style={{ color: "var(--fc-text-muted)", fontSize: 20 }}>›</span>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
