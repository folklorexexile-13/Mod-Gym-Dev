document.addEventListener("DOMContentLoaded", async () => {
  /* =====================================================================
     DATABASE & API ADAPTER CONFIGURATION
     - เมื่อทำ Backend เสร็จ ให้เปลี่ยน USE_BACKEND เป็น true และใส่ API_BASE_URL
     - โครงสร้าง JSON ด้านล่างออกแบบให้ตรงกับตาราง MySQL / REST API มาตรฐาน
  ===================================================================== */
  const CHAT_CONFIG = {
    USE_BACKEND: false, // false = ใช้ localStorage จำลอง DB | true = ยิง API จริง
    API_BASE_URL: "http://localhost:3000/api/chat",
    CURRENT_USER_ID: "user_me",
    STORAGE_KEY: "modgym_chat_db_mock_v1"
  };

  /* ข้อมูลจำลองเริ่มต้น (ตรงกับภาพ Figma เพื่อทดสอบก่อนต่อ DB) */
  const INITIAL_MOCK_DB = {
    conversations: [
      {
        conversation_id: "conv_1",
        peer_user: {
          user_id: "user_ceo",
          username: "CEO Mamypoko",
          avatar_url: "",
          is_online: true,
          last_seen_text: "ออนไลน์"
        },
        last_message_text: "สองทุ่ม ไปเล่นไหม",
        last_message_time: "10:30 AM",
        unread_count: 2,
        is_typing: true
      },
      {
        conversation_id: "conv_2",
        peer_user: {
          user_id: "user_chihuahua",
          username: "CHIHUAHUA",
          avatar_url: "",
          is_online: false,
          last_seen_text: "ใช้งานล่าสุดเมื่อ 2 นาที"
        },
        last_message_text: "รู้จักยิมแถวสวนธนไหม",
        last_message_time: "Yesterday",
        unread_count: 0,
        is_typing: false
      },
      {
        conversation_id: "conv_3",
        peer_user: {
          user_id: "user_folklore",
          username: "folklorexexile",
          avatar_url: "",
          is_online: false,
          last_seen_text: "ใช้งานล่าสุดเมื่อ 1 ชั่วโมงที่แล้ว"
        },
        last_message_text: "แนะนำเวย์โปรตีน",
        last_message_time: "Mon",
        unread_count: 0,
        is_typing: false
      }
    ],
    messages_by_conversation: {
      conv_1: [
        {
          message_id: "msg_101",
          conversation_id: "conv_1",
          sender_id: "user_ceo",
          content: "เล่นยิมที่บางมดไหมครับ",
          attachment_url: null,
          created_at_label: "10:25 AM",
          is_read: true
        },
        {
          message_id: "msg_102",
          conversation_id: "conv_1",
          sender_id: "user_me",
          content: "ไม่ครับ เล่นที่บางขุน ครับ",
          attachment_url: null,
          created_at_label: "10:28 AM",
          is_read: true
        },
        {
          message_id: "msg_103",
          conversation_id: "conv_1",
          sender_id: "user_ceo",
          content: "มาเล่นที่บางมดไหมครับ",
          attachment_url: null,
          created_at_label: "10:29 AM",
          is_read: false
        }
      ],
      conv_2: [
        {
          message_id: "msg_201",
          conversation_id: "conv_2",
          sender_id: "user_chihuahua",
          content: "รู้จักยิมแถวสวนธนไหม",
          attachment_url: null,
          created_at_label: "Yesterday",
          is_read: true
        }
      ],
      conv_3: [
        {
          message_id: "msg_301",
          conversation_id: "conv_3",
          sender_id: "user_folklore",
          content: "แนะนำเวย์โปรตีน",
          attachment_url: null,
          created_at_label: "Mon",
          is_read: true
        }
      ]
    }
  };

  /* ==================== DATA SERVICE LAYER (API / MOCK DB) ==================== */
  const ChatAPI = {
    _getLocalDB() {
      try {
        const raw = localStorage.getItem(CHAT_CONFIG.STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {
        console.error("Local DB read error:", e);
      }
      localStorage.setItem(CHAT_CONFIG.STORAGE_KEY, JSON.stringify(INITIAL_MOCK_DB));
      return JSON.parse(JSON.stringify(INITIAL_MOCK_DB));
    },

    _saveLocalDB(db) {
      localStorage.setItem(CHAT_CONFIG.STORAGE_KEY, JSON.stringify(db));
    },

    // 1. ดึงรายการห้องแชททั้งหมด (GET /api/chat/conversations)
    async getConversations() {
      if (CHAT_CONFIG.USE_BACKEND) {
        const res = await fetch(`${CHAT_CONFIG.API_BASE_URL}/conversations`, {
          credentials: "include"
        });
        if (!res.ok) throw new Error("Failed to fetch conversations");
        return await res.json();
      }
      return this._getLocalDB().conversations;
    },

    // 2. ดึงข้อความในห้องแชท (GET /api/chat/conversations/:id/messages)
    async getMessages(conversationId) {
      if (CHAT_CONFIG.USE_BACKEND) {
        const res = await fetch(`${CHAT_CONFIG.API_BASE_URL}/conversations/${conversationId}/messages`, {
          credentials: "include"
        });
        if (!res.ok) throw new Error("Failed to fetch messages");
        return await res.json();
      }
      const db = this._getLocalDB();
      return db.messages_by_conversation[conversationId] || [];
    },

    // 3. ส่งข้อความใหม่ลง Database (POST /api/chat/messages)
    async sendMessage({ conversationId, content, attachmentDataUrl = null }) {
      const nowTime = new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
      });

      if (CHAT_CONFIG.USE_BACKEND) {
        const res = await fetch(`${CHAT_CONFIG.API_BASE_URL}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            conversation_id: conversationId,
            sender_id: CHAT_CONFIG.CURRENT_USER_ID,
            content,
            attachment_url: attachmentDataUrl
          })
        });
        if (!res.ok) throw new Error("Failed to send message");
        return await res.json();
      }

      // จำลองการ INSERT ลง Database
      const db = this._getLocalDB();
      const newMsg = {
        message_id: "msg_" + Date.now(),
        conversation_id: conversationId,
        sender_id: CHAT_CONFIG.CURRENT_USER_ID,
        content,
        attachment_url: attachmentDataUrl,
        created_at_label: nowTime,
        is_read: true
      };

      if (!db.messages_by_conversation[conversationId]) {
        db.messages_by_conversation[conversationId] = [];
      }
      db.messages_by_conversation[conversationId].push(newMsg);

      const conv = db.conversations.find((c) => c.conversation_id === conversationId);
      if (conv) {
        conv.last_message_text = content || "ส่งรูปภาพ";
        conv.last_message_time = nowTime;
      }

      this._saveLocalDB(db);
      return newMsg;
    },

    // 4. อัปเดตสถานะอ่านแล้ว (PATCH /api/chat/conversations/:id/read)
    async markAsRead(conversationId) {
      if (CHAT_CONFIG.USE_BACKEND) {
        await fetch(`${CHAT_CONFIG.API_BASE_URL}/conversations/${conversationId}/read`, {
          method: "PATCH",
          credentials: "include"
        });
        return;
      }

      const db = this._getLocalDB();
      const conv = db.conversations.find((c) => c.conversation_id === conversationId);
      if (conv) conv.unread_count = 0;

      const msgs = db.messages_by_conversation[conversationId] || [];
      msgs.forEach((m) => { m.is_read = true; });
      this._saveLocalDB(db);
    }
  };

  /* ==================== UI STATE & DOM REFERENCES ==================== */
  let conversations = [];
  let activeConversationId = null;
  let searchQuery = "";
  let pendingAttachment = null;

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

  // Theme Toggle
  const themeBtn = document.getElementById("theme-btn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      document.body.classList.toggle("light-theme");
    });
  }

  function escapeHTML(str) {
    const map = {
      "&": "\x26amp;",
      "<": "\x26lt;",
      ">": "\x26gt;",
      '"': "\x26quot;",
      "'": "\x26#39;"
    };
    return String(str).replace(/[&<>"']/g, (ch) => map[ch]);
  }

  /* ==================== RENDER CONVERSATION LIST ==================== */
  function renderConversationList() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = conversations.filter((conv) => {
      if (!q) return true;
      return (
        conv.peer_user.username.toLowerCase().includes(q) ||
        (conv.last_message_text || "").toLowerCase().includes(q)
      );
    });

    conversationListEl.innerHTML = filtered
      .map((conv) => {
        const isActive = conv.conversation_id === activeConversationId;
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
    const isOutgoing = msg.sender_id === CHAT_CONFIG.CURRENT_USER_ID;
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
    activeConversationId = conversationId;
    chatRoomEl.dataset.activeConversationId = conversationId;

    const activeConv = conversations.find((c) => c.conversation_id === conversationId);
    if (!activeConv) return;

    // อัปเดต Header ด้านบน
    chatPeerNameEl.textContent = activeConv.peer_user.username;
    chatPeerAvatarEl.style.backgroundImage = activeConv.peer_user.avatar_url
      ? `url('${activeConv.peer_user.avatar_url}')`
      : "";

    chatPeerDotEl.classList.toggle("online", Boolean(activeConv.peer_user.is_online));
    chatPeerStatusTextEl.classList.toggle("online", Boolean(activeConv.peer_user.is_online));
    chatPeerStatusTextEl.textContent = activeConv.peer_user.last_seen_text;

    // แสดง/ซ่อนจุด Typing (...)
    typingIndicatorEl.classList.toggle("hidden", !activeConv.is_typing);

    if (markRead && activeConv.unread_count > 0) {
      await ChatAPI.markAsRead(conversationId);
      activeConv.unread_count = 0;
    }

    renderConversationList();

    // โหลดและแสดงข้อความในห้องแชท
    const messages = await ChatAPI.getMessages(conversationId);
    messagesScrollAreaEl.innerHTML = messages.map(createMessageBubbleHTML).join("");
    messagesScrollAreaEl.scrollTop = messagesScrollAreaEl.scrollHeight;
  }

  /* ==================== EVENT HANDLERS ==================== */
  conversationListEl.addEventListener("click", (e) => {
    const item = e.target.closest(".conversation-item[data-conversation-id]");
    if (!item) return;
    selectConversation(item.dataset.conversationId, true);
  });

  searchInputEl.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderConversationList();
  });

  messageInputEl.addEventListener("input", () => {
    const hasContent = messageInputEl.value.trim().length > 0 || Boolean(pendingAttachment);
    sendBtnEl.classList.toggle("hidden", !hasContent);
  });

  // ปุ่ม + แนบรูปภาพ
  attachBtnEl.addEventListener("click", () => {
    fileInputEl.click();
  });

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
      sendBtnEl.classList.remove("hidden");

      document.getElementById("btn-remove-attachment").addEventListener("click", () => {
        pendingAttachment = null;
        fileInputEl.value = "";
        attachmentPreviewEl.classList.add("hidden");
        sendBtnEl.classList.toggle("hidden", messageInputEl.value.trim().length === 0);
      });
    };
    reader.readAsDataURL(file);
  });

  // ส่งข้อความ (บันทึกผ่าน ChatAPI)
  messageFormEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = messageInputEl.value.trim();
    if (!text && !pendingAttachment) return;
    if (!activeConversationId) return;

    const savedMsg = await ChatAPI.sendMessage({
      conversationId: activeConversationId,
      content: text,
      attachmentDataUrl: pendingAttachment ? pendingAttachment.dataUrl : null
    });

    // ล้างช่องพิมพ์และไฟล์แนบ
    messageInputEl.value = "";
    pendingAttachment = null;
    fileInputEl.value = "";
    attachmentPreviewEl.classList.add("hidden");
    sendBtnEl.classList.add("hidden");

    // เพิ่มบับเบิลข้อความใหม่ลงหน้าจอทันที
    messagesScrollAreaEl.insertAdjacentHTML("beforeend", createMessageBubbleHTML(savedMsg));
    messagesScrollAreaEl.scrollTop = messagesScrollAreaEl.scrollHeight;

    // อัปเดตพรีวิวข้อความล่าสุดในแถบ Messages ด้านซ้าย
    conversations = await ChatAPI.getConversations();
    renderConversationList();
  });

  /* ==================== REAL-TIME HOOK (สำหรับต่อ Socket.IO ในอนาคต) ==================== */
  window.ModGymChat = {
    async onIncomingSocketMessage(incomingMsg) {
      if (incomingMsg.conversation_id === activeConversationId) {
        messagesScrollAreaEl.insertAdjacentHTML("beforeend", createMessageBubbleHTML(incomingMsg));
        messagesScrollAreaEl.scrollTop = messagesScrollAreaEl.scrollHeight;
        await ChatAPI.markAsRead(activeConversationId);
      }
      conversations = await ChatAPI.getConversations();
      renderConversationList();
    },
    setTypingStatus(conversationId, isTyping) {
      const conv = conversations.find((c) => c.conversation_id === conversationId);
      if (conv) conv.is_typing = isTyping;
      if (conversationId === activeConversationId) {
        typingIndicatorEl.classList.toggle("hidden", !isTyping);
      }
    }
  };

  /* ==================== INITIALIZE PAGE ==================== */
  conversations = await ChatAPI.getConversations();
  if (conversations.length > 0) {
    // เปิดห้องแรกโดยคง Badge '2' ไว้ให้เห็นเหมือนในดีไซน์ก่อนคลิกสลับห้อง
    await selectConversation(conversations[0].conversation_id, false);
  }
});