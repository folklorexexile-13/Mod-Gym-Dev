document.addEventListener("DOMContentLoaded", async () => {
  const CHAT_CONFIG = {
    USE_BACKEND: true,
    CURRENT_USER_ID: null,
    CURRENT_USERNAME: "Member",
    STORAGE_KEY: "modgym_chat_db_mock_v1"
  };

  /* ==================== AUTH & SESSION ==================== */
  async function checkAuthSession() {
    try {
      const res = await fetch("/session", { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.access) {
        window.location.href = "/_page/loginpage.html";
        return false;
      }
      CHAT_CONFIG.CURRENT_USER_ID = Number(data.user.user_id);
      CHAT_CONFIG.CURRENT_USERNAME = data.user.username;
      return true;
    } catch (err) {
      console.error("ตรวจสอบ Session ไม่สำเร็จ:", err);
      window.location.href = "/_page/loginpage.html";
      return false;
    }
  }

  /* ==================== HELPERS ==================== */
  function formatTimeLabel(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  }

  function escapeHTML(str) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return String(str ?? "").replace(/[&<>"']/g, (ch) => map[ch]);
  }

  /* ==================== DATA SERVICE LAYER (API) ==================== */
  const ChatAPI = {
    // 1. ดึงรายชื่อเพื่อนจาก /friends แล้วจัดโครงสร้างให้เข้ากับรายการห้องแชท
    async getConversations() {
      if (!CHAT_CONFIG.USE_BACKEND) {
        return [];
      }

      const res = await fetch("/friends", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch friends");
      const data = await res.json();
      const friends = data.friends || [];

      const convs = await Promise.all(
        friends.map(async (f) => {
          const friendId = Number(f.user_id);
          let lastText = f.status === "pending" ? "รอการตอบรับคำขอเป็นเพื่อน" : "เริ่มแชทกันเลย";
          let lastTime = "";

          try {
            const msgRes = await fetch(`/chat/${friendId}`, { credentials: "include" });
            if (msgRes.ok) {
              const msgData = await msgRes.json();
              const msgs = msgData.messages || [];
              if (msgs.length > 0) {
                const lastMsg = msgs[msgs.length - 1];
                lastText = lastMsg.message_text || "";
                lastTime = formatTimeLabel(lastMsg.created_at);
              }
            }
          } catch (_) {
            // ข้ามหากยังดึงประวัติของเพื่อนคนนี้ไม่ได้
          }

          return {
            conversation_id: String(friendId),
            peer_user: {
              user_id: friendId,
              username: f.username,
              avatar_url: f.avatar_url || "",
              is_online: f.status === "accepted",
              last_seen_text: f.status === "accepted" ? "เพื่อน" : "รอการตอบรับ"
            },
            last_message_text: lastText,
            last_message_time: lastTime,
            unread_count: 0,
            is_typing: false
          };
        })
      );

      return convs;
    },

    // 2. ดึงข้อความในห้องแชทกับเพื่อน (GET /chat/:friendId)
    async getMessages(conversationId) {
      const res = await fetch(`/chat/${conversationId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch messages");
      const data = await res.json();
      const rows = data.messages || [];

      return rows.map((m) => ({
        message_id: m.message_id,
        conversation_id: String(conversationId),
        sender_id: Number(m.sender_id),
        content: m.message_text || "",
        attachment_url: null,
        created_at_label: formatTimeLabel(m.created_at),
        is_read: Boolean(m.is_read)
      }));
    },

    // 3. แอดเพื่อนใหม่จาก username (POST /friends/request)
    async addFriendByUsername(targetUsername) {
      const res = await fetch("/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ targetUsername: targetUsername.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.access) {
        throw new Error(data.message || "ไม่สามารถเพิ่มเพื่อนได้");
      }
      return data;
    },

    async markAsRead() {
      // เผื่อต่อ endpoint อ่านแล้วในอนาคต
    }
  };

  /* ==================== AUTH CHECK ==================== */
  const isAuth = await checkAuthSession();
  if (!isAuth) return;

  /* ==================== UI STATE & DOM REFERENCES ==================== */
  let conversations = [];
  let activeConversationId = null;
  let searchQuery = "";
  let pendingAttachment = null;
  let socket = null;

  const conversationListEl = document.getElementById("conversation-list");
  const searchInputEl = document.getElementById("conversation-search-input");
  const chatRoomEl = document.getElementById("chat-room");
  const chatPeerAvatarEl = document.getElementById("chat-peer-avatar");
  const chatPeerNameEl = document.getElementById("chat-peer-name");
  const chatPeerDotEl = document.getElementById("chat-peer-dot");
  const chatPeerStatusTextEl = document.getElementById("chat-peer-status-text");
  const messagesScrollAreaEl = document.getElementById("messages-scroll-area");
  const typingIndicatorEl = document.getElementById("typing-indicator");

  const messageFormEl = document.getElementById("chat-message-form");
  const messageInputEl = document.getElementById("chat-message-input");
  const sendBtnEl = document.getElementById("btn-send-msg");
  const attachBtnEl = document.getElementById("btn-attach-file");
  const fileInputEl = document.getElementById("chat-file-input");
  const attachmentPreviewEl = document.getElementById("attachment-preview-bar");

  /* ==================== RENDER CONVERSATION LIST ==================== */
  function renderConversationList() {
    if (!conversationListEl) return;

    const q = searchQuery.trim().toLowerCase();
    const filtered = conversations.filter((conv) => {
      if (!q) return true;
      return (
        conv.peer_user.username.toLowerCase().includes(q) ||
        (conv.last_message_text || "").toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      conversationListEl.innerHTML = `
        <div class="empty-conversations" style="padding: 1rem; text-align: center; color: var(--text-muted);">
          <p style="margin-bottom: 0.75rem;">ยังไม่มีรายชื่อเพื่อนในระบบ</p>
          <button type="button" id="btn-prompt-add-friend" class="btn-outline-small">+ เพิ่มเพื่อนจาก Username</button>
        </div>
      `;
      const promptBtn = document.getElementById("btn-prompt-add-friend");
      if (promptBtn) {
        promptBtn.addEventListener("click", handleAddFriendFlow);
      }
      return;
    }

    conversationListEl.innerHTML = filtered
      .map((conv) => {
        const isActive = String(conv.conversation_id) === String(activeConversationId);
        const hasUnread = conv.unread_count > 0;
        const avatarStyle = conv.peer_user.avatar_url
          ? `style="background-image:url('${escapeHTML(conv.peer_user.avatar_url)}'); background-size:cover;"`
          : "";

        return `
          <div
            class="conversation-item ${isActive ? "active" : ""} ${hasUnread ? "has-unread" : ""}"
            data-conversation-id="${escapeHTML(conv.conversation_id)}"
            data-user-id="${escapeHTML(conv.peer_user.user_id)}"
            role="option"
            aria-selected="${isActive}"
          >
            <div class="conv-avatar-wrap">
              <div class="conv-avatar" ${avatarStyle}></div>
              ${hasUnread ? `<span class="unread-badge">${conv.unread_count}</span>` : ""}
            </div>

            <div class="conv-body">
              <div class="conv-top-row">
                <span class="conv-name">${escapeHTML(conv.peer_user.username)}</span>
                <span class="conv-time">${escapeHTML(conv.last_message_time)}</span>
              </div>
              <p class="conv-preview">${escapeHTML(conv.last_message_text)}</p>
            </div>
          </div>
        `;
      })
      .join("");
  }

  /* ==================== RENDER ACTIVE CHAT MESSAGES ==================== */
  function createMessageBubbleHTML(msg) {
    const isOutgoing = Number(msg.sender_id) === Number(CHAT_CONFIG.CURRENT_USER_ID);
    const directionClass = isOutgoing ? "outgoing" : "incoming";

    return `
      <div class="msg-row ${directionClass}" data-message-id="${escapeHTML(msg.message_id)}">
        <div class="msg-bubble">
          ${msg.attachment_url ? `<img src="${escapeHTML(msg.attachment_url)}" alt="Attachment" class="msg-image" />` : ""}
          ${msg.content ? `<div class="msg-text">${escapeHTML(msg.content).replace(/\n/g, "<br>")}</div>` : ""}
          <span class="msg-time">${escapeHTML(msg.created_at_label)}</span>
        </div>
      </div>
    `;
  }

  async function selectConversation(conversationId, markRead = false) {
    activeConversationId = String(conversationId);
    if (chatRoomEl) chatRoomEl.dataset.activeConversationId = activeConversationId;

    const activeConv = conversations.find((c) => String(c.conversation_id) === activeConversationId);
    if (!activeConv) return;

    if (chatPeerNameEl) chatPeerNameEl.textContent = activeConv.peer_user.username;
    if (chatPeerAvatarEl) {
      chatPeerAvatarEl.style.backgroundImage = activeConv.peer_user.avatar_url
        ? `url('${activeConv.peer_user.avatar_url}')`
        : "";
    }

    if (chatPeerDotEl) chatPeerDotEl.classList.toggle("online", Boolean(activeConv.peer_user.is_online));
    if (chatPeerStatusTextEl) {
      chatPeerStatusTextEl.classList.toggle("online", Boolean(activeConv.peer_user.is_online));
      chatPeerStatusTextEl.textContent = activeConv.peer_user.last_seen_text;
    }

    if (typingIndicatorEl) {
      typingIndicatorEl.classList.toggle("hidden", !activeConv.is_typing);
    }

    if (markRead && activeConv.unread_count > 0) {
      await ChatAPI.markAsRead(activeConversationId);
      activeConv.unread_count = 0;
    }

    renderConversationList();

    if (messagesScrollAreaEl) {
      const messages = await ChatAPI.getMessages(activeConversationId);
      messagesScrollAreaEl.innerHTML = messages.map(createMessageBubbleHTML).join("");
      messagesScrollAreaEl.scrollTop = messagesScrollAreaEl.scrollHeight;
    }
  }

  async function handleAddFriendFlow() {
    const username = prompt("กรอก Username ของเพื่อนที่ต้องการเพิ่ม:");
    if (!username || !username.trim()) return;

    try {
      const res = await ChatAPI.addFriendByUsername(username);
      alert(res.message || "เพิ่มเพื่อนสำเร็จ");
      conversations = await ChatAPI.getConversations();
      renderConversationList();
      if (conversations.length > 0) {
        const added = conversations.find(
          (c) => c.peer_user.username.toLowerCase() === username.trim().toLowerCase()
        );
        await selectConversation((added || conversations[0]).conversation_id, true);
      }
    } catch (err) {
      alert(err.message || "ไม่สามารถเพิ่มเพื่อนได้");
    }
  }

  /* ==================== SOCKET.IO REAL-TIME ==================== */
  function initSocket() {
    if (typeof io === "undefined") {
      console.warn("ไม่พบไลบรารี Socket.IO client");
      return;
    }

    socket = io({ withCredentials: true });

    socket.on("chat:receive", async (msg) => {
      const senderId = Number(msg.sender_id);
      const receiverId = Number(msg.receiver_id);
      const myId = Number(CHAT_CONFIG.CURRENT_USER_ID);
      const peerId = senderId === myId ? receiverId : senderId;

      if (activeConversationId && Number(activeConversationId) === peerId && messagesScrollAreaEl) {
        const exists = messagesScrollAreaEl.querySelector(`[data-message-id="${msg.message_id}"]`);
        if (!exists) {
          const formattedMsg = {
            message_id: msg.message_id,
            conversation_id: String(peerId),
            sender_id: senderId,
            content: msg.message_text || "",
            attachment_url: null,
            created_at_label: formatTimeLabel(msg.created_at),
            is_read: Boolean(msg.is_read)
          };
          messagesScrollAreaEl.insertAdjacentHTML("beforeend", createMessageBubbleHTML(formattedMsg));
          messagesScrollAreaEl.scrollTop = messagesScrollAreaEl.scrollHeight;
        }
      }

      const conv = conversations.find((c) => Number(c.peer_user.user_id) === peerId);
      if (conv) {
        conv.last_message_text = msg.message_text || "";
        conv.last_message_time = formatTimeLabel(msg.created_at);
        if (!activeConversationId || Number(activeConversationId) !== peerId) {
          conv.unread_count = (conv.unread_count || 0) + 1;
        }
        renderConversationList();
      } else {
        conversations = await ChatAPI.getConversations();
        renderConversationList();
      }
    });
  }

  function sendMessageRealtime(conversationId, content) {
    return new Promise((resolve, reject) => {
      if (!socket || !socket.connected) {
        reject(new Error("ยังไม่ได้เชื่อมต่อ Real-time กับเซิร์ฟเวอร์"));
        return;
      }

      socket.emit(
        "chat:send",
        {
          receiver_id: Number(conversationId),
          message_text: content
        },
        (res) => {
          if (res && res.access && res.message) {
            resolve({
              message_id: res.message.message_id,
              conversation_id: String(conversationId),
              sender_id: Number(res.message.sender_id),
              content: res.message.message_text,
              attachment_url: null,
              created_at_label: formatTimeLabel(res.message.created_at),
              is_read: Boolean(res.message.is_read)
            });
          } else {
            reject(new Error(res?.message || "ส่งข้อความไม่สำเร็จ"));
          }
        }
      );
    });
  }

  /* ==================== EVENT HANDLERS ==================== */
  if (conversationListEl) {
    conversationListEl.addEventListener("click", (e) => {
      const item = e.target.closest(".conversation-item[data-conversation-id]");
      if (!item) return;
      selectConversation(item.dataset.conversationId, true);
    });
  }

  if (searchInputEl) {
    searchInputEl.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderConversationList();
    });
  }

  if (messageInputEl && sendBtnEl) {
    messageInputEl.addEventListener("input", () => {
      const hasContent = messageInputEl.value.trim().length > 0 || Boolean(pendingAttachment);
      sendBtnEl.classList.toggle("hidden", !hasContent);
    });
  }

  if (attachBtnEl && fileInputEl) {
    attachBtnEl.addEventListener("click", () => {
      fileInputEl.click();
    });
  }

  if (fileInputEl && attachmentPreviewEl) {
    fileInputEl.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        pendingAttachment = { name: file.name, dataUrl: reader.result };
        attachmentPreviewEl.classList.remove("hidden");
        attachmentPreviewEl.innerHTML = `
          <span>📎 ${escapeHTML(file.name)}</span>
          <button type="button" id="btn-remove-attachment">✕</button>
        `;
        if (sendBtnEl) sendBtnEl.classList.remove("hidden");

        const removeBtn = document.getElementById("btn-remove-attachment");
        if (removeBtn) {
          removeBtn.addEventListener("click", () => {
            pendingAttachment = null;
            fileInputEl.value = "";
            attachmentPreviewEl.classList.add("hidden");
            if (sendBtnEl && messageInputEl) {
              sendBtnEl.classList.toggle("hidden", messageInputEl.value.trim().length === 0);
            }
          });
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (messageFormEl && messageInputEl) {
    messageFormEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = messageInputEl.value.trim();
      if (!text && !pendingAttachment) return;
      if (!activeConversationId) {
        alert("กรุณาเลือกเพื่อนก่อนส่งข้อความ");
        return;
      }

      if (!text && pendingAttachment) {
        alert("ระบบแชทในฐานข้อมูลปัจจุบันรองรับเฉพาะข้อความตัวอักษรครับ");
        return;
      }

      try {
        await sendMessageRealtime(activeConversationId, text);

        messageInputEl.value = "";
        pendingAttachment = null;
        if (fileInputEl) fileInputEl.value = "";
        if (attachmentPreviewEl) attachmentPreviewEl.classList.add("hidden");
        if (sendBtnEl) sendBtnEl.classList.add("hidden");
      } catch (err) {
        console.error("ส่งข้อความ Real-time ล้มเหลว:", err);
        alert(err.message || "ส่งข้อความไม่สำเร็จ");
      }
    });
  }

  /* ==================== INITIALIZE PAGE ==================== */
  try {
    initSocket();
    conversations = await ChatAPI.getConversations();
    renderConversationList();
    if (conversations.length > 0) {
      await selectConversation(conversations[0].conversation_id, false);
    } else if (messagesScrollAreaEl) {
      messagesScrollAreaEl.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 2rem;">
          ยังไม่มีเพื่อนในระบบ ลองเพิ่มเพื่อนเพื่อเริ่มแชทได้เลยครับ
        </div>
      `;
    }
  } catch (err) {
    console.error("เริ่มต้นหน้าแชทล้มเหลว:", err);
  }
});