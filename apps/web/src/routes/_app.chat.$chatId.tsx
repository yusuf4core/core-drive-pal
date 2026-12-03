import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState, F, PageHeader, Sheet } from "@/components/fc/ui";
import { CheckIcon, HelpIcon, MessageIcon, MoreHorizontalIcon } from "@/components/fc/icons";
import { pageHead } from "@4core/core/head";
import { chatUnreadCount, filterBlockedChats, quickChatText, type ChatMessage } from "@4core/core/chat";
import { isUnder16, useDemo, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/chat/$chatId")({
  head: pageHead("Messages", "Chat with friends and your 4Core groups."),
  component: ChatScreen,
});

function ChatScreen() {
  const { chatId } = Route.useParams();
  const nav = useNavigate();
  const s = useDemo();
  const thread = filterBlockedChats(s.chats, s.social.blockedIds).find((item) => item.id === chatId);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const longPress = useRef<number | null>(null);
  const age = userAge(s.dob);
  const under16 = isUnder16(s.dob);

  useEffect(() => {
    if (!thread || under16 || !s.messagingEnabled) return;
    s.markChatRead(chatId);
  }, [chatId, thread?.messages.length, under16, s.messagingEnabled]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [thread?.messages.length]);

  if (under16) return <div className="fc-page"><PageHeader title="Messages" backTo="/squad" /><div style={{ padding: 16 }}><EmptyState title="Messages are for 16 and over" message="Chats stay locked under 16 to keep younger athletes safe. You can still track training and use 4Core Coach." /></div></div>;
  if (!s.messagingEnabled) return <div className="fc-page"><PageHeader title="Messages" backTo="/squad" /><div style={{ padding: 16 }}><EmptyState title="Messaging is off" message="Turn messaging back on in Settings to use friend and group chats." action={<button className="fc-btn" onClick={() => void nav({ to: "/profile", search: { view: "settings" } })}>Open Settings</button>} /></div></div>;
  if (!thread) return <div className="fc-page"><PageHeader title="Messages" backTo="/squad" /><div style={{ padding: 16 }}><EmptyState title="Chat not found" message="This demo chat may have been removed." /></div></div>;

  const send = (text = draft) => {
    const result = s.sendChatMessage(chatId, text);
    if (!result.ok) {
      setNote(result.reason ?? "That message wasn't sent. Keep it friendly.");
      return;
    }
    setDraft("");
    setNote(result.masked ? "Mild swearing was hidden." : "");
  };

  const quickAction = (kind: "nudge" | "core" | "pr" | "train") => {
    send(quickChatText(kind, thread.title));
    if (kind === "train") toast.success("Train together invite sent");
  };

  return (
    <div className="fc-page" style={{ height: "calc(100dvh - 68px - env(safe-area-inset-bottom))", minHeight: 480, display: "flex", flexDirection: "column", background: "var(--fc-bg)" }}>
      <PageHeader title={thread.title} backTo="/squad" />
      <div style={{ background: "var(--fc-surface)", padding: "8px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ ...F.sub, fontSize: 13 }}>{thread.kind === "group" ? "Group chat" : "Friend chat"} · {chatUnreadCount(thread)} unread</span>
        <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 10px", fontSize: 13, border: 0 }} onClick={() => setSafetyOpen(true)}><HelpIcon size={17} />Chat safety</button>
      </div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "10px 12px", flexShrink: 0 }} aria-label="Quick chat actions">
        <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 13, whiteSpace: "nowrap" }} onClick={() => quickAction("nudge")}>Nudge</button>
        <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 13, whiteSpace: "nowrap" }} onClick={() => quickAction("core")}>Cheer a core</button>
        <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 13, whiteSpace: "nowrap" }} onClick={() => quickAction("pr")}>Cheer a PB</button>
        <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 13, whiteSpace: "nowrap" }} onClick={() => quickAction("train")}>Train together?</button>
      </div>
      <div ref={scrollRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "12px 16px 20px", display: "flex", flexDirection: "column", gap: 12 }} aria-label={`Messages with ${thread.title}`}>
        {thread.messages.map((message) => {
          const own = message.senderId === "self";
          const reactions = Object.entries(message.reactions).filter(([, people]) => people.length > 0);
          return (
            <article key={message.id} style={{ alignSelf: own ? "flex-end" : "flex-start", maxWidth: "86%", display: "flex", flexDirection: "column", alignItems: own ? "flex-end" : "flex-start", gap: 4 }}>
              {!own && <span style={{ ...F.sub, fontSize: 13 }}>{message.senderName}</span>}
              <div
                onContextMenu={(event) => { event.preventDefault(); setSelectedMessage(message); }}
                onTouchStart={() => { longPress.current = window.setTimeout(() => setSelectedMessage(message), 550); }}
                onTouchEnd={() => { if (longPress.current !== null) window.clearTimeout(longPress.current); }}
                onTouchMove={() => { if (longPress.current !== null) window.clearTimeout(longPress.current); }}
                style={{ background: own ? "#5802ae" : "var(--fc-surface)", color: own ? "#ffffff" : "var(--fc-text)", borderRadius: "var(--fc-radius-card)", padding: "10px 12px", fontSize: 16, lineHeight: 1.45 }}
              >
                {message.text}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {reactions.map(([reaction, people]) => <button key={reaction} className="fc-btn-secondary" style={{ minHeight: 36, height: 36, padding: "0 8px", fontSize: 13 }} onClick={() => s.toggleChatReaction(chatId, message.id, reaction)}>{reaction} {people.length}</button>)}
                <button aria-label={`React to ${own ? "your" : message.senderName + "'s"} message`} onClick={() => s.toggleChatReaction(chatId, message.id, "Cheer")} style={{ minHeight: 40, minWidth: 44, border: 0, background: "transparent", color: "var(--fc-accent-text)", fontSize: 13, fontWeight: 600 }}>Cheer</button>
                {!own && <button aria-label="Message options" onClick={() => setSelectedMessage(message)} style={{ minHeight: 40, minWidth: 40, border: 0, background: "transparent", color: "var(--fc-text-muted)" }}><MoreHorizontalIcon size={17} /></button>}
              </div>
              {own && <span style={{ ...F.sub, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>{message.readBy.some((id) => id !== "self") ? <><CheckIcon size={13} />Read</> : "Sent"}</span>}
            </article>
          );
        })}
      </div>
      <div style={{ flexShrink: 0, background: "var(--fc-surface)", padding: "10px 12px max(12px, env(safe-area-inset-bottom))", borderTop: "1px solid var(--fc-border)" }}>
        {note && <p role="status" style={{ ...F.sub, color: "var(--fc-text)", background: "var(--fc-surface-2)", borderRadius: "var(--fc-radius-inner)", padding: 10, margin: "0 0 8px" }}>{note}</p>}
        <form onSubmit={(event) => { event.preventDefault(); send(); }} style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          <label style={{ flex: 1 }}><span className="sr-only">Message</span><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} placeholder="Message" rows={1} style={{ width: "100%", minHeight: 48, maxHeight: 120, resize: "vertical", border: 0, borderRadius: "var(--fc-radius-inner)", background: "var(--fc-input-bg)", color: "var(--fc-text)", padding: 13, fontSize: 16, lineHeight: 1.4 }} /></label>
          <button type="submit" className="fc-btn" aria-label="Send message" disabled={!draft.trim()} style={{ width: 52, height: 52, padding: 0 }}><MessageIcon size={21} /></button>
        </form>
        <p style={{ ...F.sub, fontSize: 13, margin: "6px 2px 0" }}>Keep it friendly. Under 18s can't share contact details or links.</p>
      </div>

      <Sheet open={safetyOpen} onClose={() => setSafetyOpen(false)} title="How we keep chats safe">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {["Chats are for people aged 16 and over.", "Mild swearing is hidden. Offensive, sexual, threatening and bullying messages are blocked.", "Under 18s cannot share phone numbers, emails, handles or links.", "Long-press a message to report it or block the sender.", "You can turn all messaging off in Settings."].map((text) => <p key={text} style={{ ...F.body, margin: 0 }}>{text}</p>)}
        </div>
      </Sheet>
      <Sheet open={selectedMessage !== null} onClose={() => setSelectedMessage(null)} title="Message options">
        <button className="fc-btn-secondary" onClick={() => { if (selectedMessage) { s.reportPerson(selectedMessage.senderId); toast.success("Report noted for the demo"); } setSelectedMessage(null); }}>Report message</button>
        {selectedMessage && selectedMessage.senderId !== "self" && <button className="fc-btn-secondary" style={{ color: "var(--fc-danger)" }} onClick={() => { s.blockPerson(selectedMessage.senderId); setSelectedMessage(null); toast.success("Sender blocked"); void nav({ to: "/squad" }); }}>Block sender</button>}
      </Sheet>
    </div>
  );
}
