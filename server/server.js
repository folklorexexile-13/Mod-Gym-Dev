const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mysql = require("mysql2");
const session = require("express-session");
const crypto = require("crypto");
const { promisify } = require("util");
const path = require("path");

const scrypt = promisify(crypto.scrypt);
const app = express();
const server = http.createServer(app); // สร้าง HTTP server ครอบ Express
const io = new Server(server);

const host = "127.0.0.1";
const port = 3005; // ใช้พอร์ต 3005 เลี่ยงพอร์ต 3001 ที่ชนกัน

// 1. ตั้งค่าการรับข้อมูล JSON และชี้โฟลเดอร์หน้าเว็บ (ถอยออกจากโฟลเดอร์ server 1 ชั้น)
app.use(express.json({ limit: "5mb" }));
app.use(express.static(path.join(__dirname, "../public")));
app.use("/public", express.static(path.join(__dirname, "../public")));

// 2. ตั้งค่า Session สำหรับจำการล็อกอิน
const sessionMiddleware = session({
  name: "modgym_sid",
  secret: "modgym-secret-key-2026",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax", // ปรับเป็น lax เพื่อรองรับการส่ง cookie ระหว่าง navigate / socket ได้ลื่นขึ้นบน localhost
    secure: false,
    maxAge: 1000 * 60 * 60 * 2, // อยู่ได้ 2 ชั่วโมง
  },
});

app.use(sessionMiddleware);

// แชร์ Session ของ Express ให้ Socket.IO
io.use((socket, next) => {
  sessionMiddleware(socket.request, socket.request.res || {}, next);
});

// 3. เชื่อมต่อฐานข้อมูล MySQL
const con = mysql.createConnection({
  host: "127.0.0.1",
  port: 3306,
  user: "root",
  password: "",
  database: "modgym_db",
});

con.connect((err) => {
  if (err) {
    console.error("เชื่อมต่อฐานข้อมูลไม่สำเร็จ:", err.message);
    return;
  }
  console.log("เชื่อมต่อ Database: modgym_db สำเร็จ");

  // ==================== สร้างตารางทั้งหมด ====================
  
  // 1. ตาราง users (เพิ่ม name_tag และ location)
  const createUsersTable = `
    CREATE TABLE IF NOT EXISTS users (
      user_id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      email VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      avatar_url VARCHAR(255) DEFAULT NULL,
      bio TEXT DEFAULT NULL,
      name_tag VARCHAR(50) DEFAULT NULL,
      location VARCHAR(100) DEFAULT NULL,
      theme_mode ENUM('dark', 'light') DEFAULT 'dark',
      last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `;

  // 1.5 สร้างตาราง Workout Calendar สำหรับบันทึกวันที่ออกกำลังกาย
  const createWorkoutCalendarTable = `
    CREATE TABLE IF NOT EXISTS workout_calendar (
      log_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      log_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY unique_log (user_id, log_date),
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `;

  // 2-4. ตารางระบบ Feed โพสต์
  const createFeedTables = [
    `CREATE TABLE IF NOT EXISTS posts (
      post_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      content TEXT,
      media_url VARCHAR(255) DEFAULT NULL,
      tag_gym VARCHAR(100) DEFAULT NULL,
      routine VARCHAR(100) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    `CREATE TABLE IF NOT EXISTS post_likes (
      post_id INT NOT NULL,
      user_id INT NOT NULL,
      PRIMARY KEY (post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    `CREATE TABLE IF NOT EXISTS post_comments (
      comment_id INT AUTO_INCREMENT PRIMARY KEY,
      post_id INT NOT NULL,
      user_id INT NOT NULL,
      comment_text TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  ];

  // 5. ตารางระบบ Workout Notes (รองรับ Category และ Pinned)
  const createWorkoutNotesTable = `
    CREATE TABLE IF NOT EXISTS workout_notes (
      note_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      note_date DATE NOT NULL,
      title VARCHAR(100) NOT NULL,
      category VARCHAR(50) DEFAULT 'General',
      content TEXT,
      is_pinned BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `;

  // 6-9. ตาราง Gyms, Friends, Chat และ Notifications
  const createRemainingTables = [
    `CREATE TABLE IF NOT EXISTS gyms (
      gym_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT DEFAULT NULL,
      address VARCHAR(255) DEFAULT NULL,
      latitude DECIMAL(10, 7) NOT NULL,
      longitude DECIMAL(10, 7) NOT NULL,
      opening_hours VARCHAR(100) DEFAULT NULL,
      rating DECIMAL(2, 1) DEFAULT 5.0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    `CREATE TABLE IF NOT EXISTS friends (
      friendship_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      friend_id INT NOT NULL,
      status ENUM('pending', 'accepted') DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY unique_friendship (user_id, friend_id),
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      FOREIGN KEY (friend_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    `CREATE TABLE IF NOT EXISTS chat_messages (
      message_id INT AUTO_INCREMENT PRIMARY KEY,
      sender_id INT NOT NULL,
      receiver_id INT NOT NULL,
      message_text TEXT NOT NULL,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    `CREATE TABLE IF NOT EXISTS notifications (
      notif_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      actor_id INT DEFAULT NULL,
      type ENUM('like', 'comment', 'friend', 'system') DEFAULT 'system',
      message VARCHAR(255) NOT NULL,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      FOREIGN KEY (actor_id) REFERENCES users(user_id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  ];

  // สั่ง Query สร้างตาราง users
  con.query(createUsersTable, (err) => {
    if (err) {
      console.error("สร้างตาราง users ไม่สำเร็จ:", err.message);
    } else {
      console.log("ตาราง users พร้อมใช้งาน");
      // สั่ง ALTER TABLE เผื่อเครื่องเพื่อนหรือเครื่องคุณที่มีตาราง users อยู่แล้ว แต่ยังไม่มีคอลัมน์ใหม่
      const alterUsers = "ALTER TABLE users ADD COLUMN name_tag VARCHAR(50) DEFAULT NULL, ADD COLUMN location VARCHAR(100) DEFAULT NULL";
      con.query(alterUsers, () => { /* ปล่อยผ่านเงียบๆ กรณีที่คอลัมน์มีอยู่แล้ว */ });
    }
  });

  // สั่งสร้างตารางปฏิทิน
  con.query(createWorkoutCalendarTable, (err) => {
    if (err) console.error("สร้างตาราง workout_calendar ไม่สำเร็จ:", err.message);
    else console.log("ตาราง workout_calendar พร้อมใช้งาน");
  });

  createFeedTables.forEach((sqlQuery) => {
    con.query(sqlQuery, (err) => {
      if (err) console.error("สร้างตารางฟีดไม่สำเร็จ:", err.message);
    });
  });
  console.log("สั่งตรวจสอบ/สร้างตารางระบบฟีด (posts, likes, comments) แล้ว");

  con.query(createWorkoutNotesTable, (err) => {
    if (err) console.error("สร้างตาราง workout_notes ไม่สำเร็จ:", err.message);
    else console.log("ตาราง workout_notes พร้อมใช้งาน (รองรับ Category & Pinned)");
  });

  createRemainingTables.forEach((sqlQuery) => {
    con.query(sqlQuery, (err) => {
      if (err) console.error("สร้างตารางที่เหลือไม่สำเร็จ:", err.message);
    });
  });
  console.log("ตาราง gyms, friends, chat_messages และ notifications พร้อมใช้งาน");

  // เพิ่มข้อมูลยิมตัวอย่างอัตโนมัติ
  con.query("SELECT COUNT(*) AS count FROM gyms", (err, rows) => {
    if (!err && rows[0].count === 0) {
      const seedGyms = `
        INSERT INTO gyms (name, description, address, latitude, longitude, opening_hours, rating) VALUES
        ('KMUTT Fitness Center', 'ฟิตเนสภายในมหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี อุปกรณ์เวทและคาร์ดิโอครบครัน', '126 ถ.ประชาอุทิศ แขวงบางมด เขตทุ่งครุ กรุงเทพฯ', 13.6513000, 100.4964000, '08:00 - 20:30', 4.8),
        ('Bangmod Sport Complex', 'ศูนย์กีฬาและลู่วิ่งมาตรฐาน เหมาะสำหรับสายวิ่งและบอดี้เวท', 'ซอยประชาอุทิศ 45 บางมด ทุ่งครุ กรุงเทพฯ', 13.6485000, 100.4932000, '06:00 - 21:00', 4.6),
        ('Iron Mod Gym Pracha Uthit', 'ยิมสายเพาะกายและ Powerlifting เปิดบริการถึงดึก', 'ถนนประชาอุทิศ แขวงบางมด เขตทุ่งครุ กรุงเทพฯ', 13.6552000, 100.4991000, '07:00 - 23:00', 4.7)
      `;
      con.query(seedGyms, (seedErr) => {
        if (!seedErr) console.log("เพิ่มข้อมูลยิมตัวอย่างเริ่มต้นเรียบร้อย");
      });
    }
  });
});

function queryDB(sql) {
  return new Promise((resolve, reject) => {
    con.query(sql, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
}

// ==================== API AUTH & USER ====================

// 4. API สมัครสมาชิก (/register)
app.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password || password.length < 6) {
      return res.status(400).json({
        access: false,
        message: "กรุณากรอกข้อมูลให้ครบ และรหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
      });
    }

    const passwordHash = await hashPassword(password);
    const sql = mysql.format(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
      [username.trim(), email.trim(), passwordHash]
    );
    await queryDB(sql);

    res.status(201).json({ access: true, message: "สมัครสมาชิกสำเร็จ" });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        access: false,
        message: "ชื่อผู้ใช้หรืออีเมลนี้ถูกใช้งานแล้ว",
      });
    }
    res.status(500).json({ access: false, message: "ไม่สามารถสมัครสมาชิกได้" });
  }
});

// 5. API เข้าสู่ระบบ (/login)
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ access: false, message: "กรุณากรอกอีเมลและรหัสผ่าน" });
    }

    const sql = mysql.format("SELECT * FROM users WHERE email = ?", [email.trim()]);
    const rows = await queryDB(sql);
    const user = rows[0];

    if (!user || !(await checkPassword(password, user.password_hash))) {
      return res.status(401).json({ access: false, message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" });
    }

    req.session.user = {
      user_id: user.user_id,
      username: user.username,
      email: user.email,
      theme_mode: user.theme_mode,
    };

    res.json({ access: true, message: "เข้าสู่ระบบสำเร็จ", user: req.session.user });
  } catch (e) {
    res.status(500).json({ access: false, message: "ระบบขัดข้อง ไม่สามารถเข้าสู่ระบบได้" });
  }
});

// 6. API เช็คข้อมูลผู้ใช้ปัจจุบัน (/session)
app.get("/session", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ access: false, message: "ยังไม่ได้เข้าสู่ระบบ" });
  }
  res.json({ access: true, user: req.session.user });
});

// 7. API ออกจากระบบ (/logout)
app.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("modgym_sid", { path: "/" });
    res.json({ access: false, message: "ออกจากระบบสำเร็จ" });
  });
});

// หน้าแรกสุดให้เด้งไปหน้า Login
app.get("/", (req, res) => {
  res.redirect("/_page/loginpage.html");
});

// ==================== API ระบบฟีดโพสต์ (Feed) ====================

// 8. ดึงรายการโพสต์ทั้งหมดพร้อมยอดไลก์และคอมเมนต์
app.get("/posts", async (req, res) => {
  try {
    const currentUserId = req.session.user ? req.session.user.user_id : 0;

// ดึง u.avatar_url และ u.name_tag เพิ่มเข้ามาด้วย
    const postsSql = mysql.format(
      `SELECT p.*, u.username, u.name_tag, u.avatar_url,
        (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) AS likes_count,
        (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id AND user_id = ?) AS is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.user_id
       ORDER BY p.created_at DESC`,
      [currentUserId]
    );
    const posts = await queryDB(postsSql);

    const comments = await queryDB(
      `SELECT c.post_id, c.comment_text AS text, u.username AS author
       FROM post_comments c
       JOIN users u ON c.user_id = u.user_id
       ORDER BY c.created_at ASC`
    );

    const postsWithComments = posts.map((post) => ({
      ...post,
      comments: comments.filter((c) => c.post_id === post.post_id),
    }));

    res.json(postsWithComments);
  } catch (e) {
    console.error("โหลดโพสต์ล้มเหลว:", e);
    res.status(500).json({ message: "ไม่สามารถโหลดโพสต์ได้" });
  }
});

// 9. สร้างโพสต์ใหม่
app.post("/posts", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ message: "กรุณาเข้าสู่ระบบก่อนโพสต์" });
  try {
    const { content, tag_gym, routine } = req.body;
    const sql = mysql.format(
      "INSERT INTO posts (user_id, content, tag_gym, routine) VALUES (?, ?, ?, ?)",
      [req.session.user.user_id, content || "", tag_gym || null, routine || null]
    );
    await queryDB(sql);
    res.status(201).json({ message: "สร้างโพสต์สำเร็จ" });
  } catch (e) {
    console.error("สร้างโพสต์ล้มเหลว:", e);
    res.status(500).json({ message: "ไม่สามารถสร้างโพสต์ได้" });
  }
});

// 10. กดไลก์ / ยกเลิกไลก์ + บันทึกแจ้งเตือนเจ้าของโพสต์
app.post("/posts/:id/like", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ message: "Unauthorized" });
  try {
    const postId = req.params.id;
    const userId = req.session.user.user_id;
    const actorName = req.session.user.username;

    const checkSql = mysql.format("SELECT * FROM post_likes WHERE post_id = ? AND user_id = ?", [postId, userId]);
    const existing = await queryDB(checkSql);

    if (existing.length > 0) {
      await queryDB(mysql.format("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?", [postId, userId]));
    } else {
      await queryDB(mysql.format("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)", [postId, userId]));

      const postRows = await queryDB(
        mysql.format("SELECT user_id FROM posts WHERE post_id = ?", [postId])
      );
      if (postRows.length > 0) {
        const ownerId = Number(postRows[0].user_id);
        if (ownerId !== Number(userId)) {
          await queryDB(
            mysql.format(
              "INSERT INTO notifications (user_id, actor_id, type, message) VALUES (?, ?, 'like', ?)",
              [ownerId, userId, `${actorName} ได้ถูกใจโพสต์ของคุณ`]
            )
          );
        }
      }
    }
    res.json({ success: true });
  } catch (e) {
    console.error("เกิดข้อผิดพลาดในการกดไลก์:", e);
    res.status(500).json({ message: "เกิดข้อผิดพลาดในการกดไลก์" });
  }
});

// 11. เพิ่มความคิดเห็น + บันทึกแจ้งเตือนเจ้าของโพสต์
app.post("/posts/:id/comments", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ message: "Unauthorized" });
  try {
    const postId = req.params.id;
    const userId = req.session.user.user_id;
    const actorName = req.session.user.username;
    const { comment_text } = req.body;

    if (!comment_text || !comment_text.trim()) return res.status(400).json({ message: "กรุณาพิมพ์ข้อความ" });

    const trimmedComment = comment_text.trim();
    const sql = mysql.format(
      "INSERT INTO post_comments (post_id, user_id, comment_text) VALUES (?, ?, ?)",
      [postId, userId, trimmedComment]
    );
    await queryDB(sql);

    const postRows = await queryDB(
      mysql.format("SELECT user_id FROM posts WHERE post_id = ?", [postId])
    );
    if (postRows.length > 0) {
      const ownerId = Number(postRows[0].user_id);
      if (ownerId !== Number(userId)) {
        const shortComment =
          trimmedComment.length > 40
            ? `${trimmedComment.slice(0, 40)}...`
            : trimmedComment;
        await queryDB(
          mysql.format(
            "INSERT INTO notifications (user_id, actor_id, type, message) VALUES (?, ?, 'comment', ?)",
            [ownerId, userId, `${actorName} แสดงความคิดเห็น: "${shortComment}"`]
          )
        );
      }
    }

    res.status(201).json({ success: true });
  } catch (e) {
    console.error("ไม่สามารถส่งความคิดเห็นได้:", e);
    res.status(500).json({ message: "ไม่สามารถส่งความคิดเห็นได้" });
  }
});

// ==================== API ระบบโปรไฟล์ (Profile) ====================

// 12. ดึงข้อมูลโปรไฟล์ของตัวเอง (เพิ่ม NameTag และ Location)
app.get("/profile", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const sql = mysql.format(
      "SELECT username, name_tag, location, email, bio, avatar_url, theme_mode FROM users WHERE user_id = ?",
      [req.session.user.user_id]
    );
    const rows = await queryDB(sql);
    if (rows.length === 0) return res.status(404).json({ access: false, message: "ไม่พบผู้ใช้" });

    res.json({ access: true, user: rows[0] });
  } catch (e) {
    console.error("โหลดโปรไฟล์ล้มเหลว:", e);
    res.status(500).json({ access: false, message: "ระบบขัดข้อง" });
  }
});
// 13. อัปเดตข้อมูลโปรไฟล์ (เซฟรูปลง Database ด้วย)
app.post("/profile/update", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const { username, bio, name_tag, location, avatar_url } = req.body; // รับ avatar_url มาด้วย

    if (!username || !username.trim()) return res.status(400).json({ access: false, message: "กรุณากรอกชื่อผู้ใช้" });

    const sql = mysql.format(
      "UPDATE users SET username = ?, bio = ?, name_tag = ?, location = ?, avatar_url = ? WHERE user_id = ?",
      [username.trim(), bio || null, name_tag || null, location || null, avatar_url || null, req.session.user.user_id]
    );
    await queryDB(sql);

    req.session.user.username = username.trim();
    res.json({ access: true, message: "อัปเดตโปรไฟล์สำเร็จ" });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ access: false, message: "ชื่อผู้ใช้นี้มีคนใช้แล้ว" });
    res.status(500).json({ access: false, message: "อัปเดตโปรไฟล์ไม่สำเร็จ" });
  }
});

// ==================== API ระบบ Workout Calendar ====================

// ดึงข้อมูลวันที่ออกกำลังกายในเดือนนั้นๆ
app.get("/workout-calendar/:year/:month", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false });
  try {
    const { year, month } = req.params;
    // ค้นหาวันที่ในเดือนที่เลือก
    const startDate = `${year}-${month.padStart(2, '0')}-01`;
    const endDate = `${year}-${month.padStart(2, '0')}-31`;

    const sql = mysql.format(
      "SELECT log_date FROM workout_calendar WHERE user_id = ? AND log_date BETWEEN ? AND ?",
      [req.session.user.user_id, startDate, endDate]
    );
    const logs = await queryDB(sql);
    
    // แปลงข้อมูลให้อยู่ในรูปแบบ Array ของวันที่
    const activeDates = logs.map(log => {
      const d = new Date(log.log_date);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      return d.toISOString().split('T')[0];
    });
    
    res.json({ access: true, activeDates });
  } catch (e) {
    res.status(500).json({ access: false });
  }
});

// กดติ๊กเพื่อเพิ่ม/ลบ วันที่ออกกำลังกาย (Toggle)
app.post("/workout-calendar/toggle", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false });
  try {
    const { date } = req.body;
    const userId = req.session.user.user_id;

    // เช็คว่ามีข้อมูลของวันนี้หรือยัง
    const checkSql = mysql.format("SELECT * FROM workout_calendar WHERE user_id = ? AND log_date = ?", [userId, date]);
    const existing = await queryDB(checkSql);

    let status = "added";
    if (existing.length > 0) {
      await queryDB(mysql.format("DELETE FROM workout_calendar WHERE user_id = ? AND log_date = ?", [userId, date]));
      status = "removed";
    } else {
      await queryDB(mysql.format("INSERT INTO workout_calendar (user_id, log_date) VALUES (?, ?)", [userId, date]));
    }
    
    res.json({ access: true, status });
  } catch (e) {
    res.status(500).json({ access: false, message: "เกิดข้อผิดพลาด" });
  }
});

// ==================== API ระบบ Workout Notes ====================

// 14. ดึงบันทึกตารางฝึกทั้งหมด
app.get("/workout-notes", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const sql = mysql.format(
      "SELECT * FROM workout_notes WHERE user_id = ? ORDER BY is_pinned DESC, note_date DESC, created_at DESC",
      [req.session.user.user_id]
    );
    const notes = await queryDB(sql);
    res.json({ access: true, notes });
  } catch (e) {
    res.status(500).json({ access: false, message: "ระบบขัดข้อง" });
  }
});

// 15. สร้างบันทึกตารางฝึกใหม่
app.post("/workout-notes", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const { note_date, title, category, content, is_pinned } = req.body;
    const sql = mysql.format(
      "INSERT INTO workout_notes (user_id, note_date, title, category, content, is_pinned) VALUES (?, ?, ?, ?, ?, ?)",
      [req.session.user.user_id, note_date, title.trim(), category || "General", content || "", is_pinned || false]
    );
    await queryDB(sql);
    res.status(201).json({ access: true, message: "บันทึกสำเร็จ" });
  } catch (e) {
    res.status(500).json({ access: false, message: "ไม่สามารถบันทึกได้" });
  }
});

// 16. แก้ไขบันทึก (Edit)
app.put("/workout-notes/:id", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const { note_date, title, category, content, is_pinned } = req.body;
    const sql = mysql.format(
      "UPDATE workout_notes SET note_date = ?, title = ?, category = ?, content = ?, is_pinned = ? WHERE note_id = ? AND user_id = ?",
      [note_date, title.trim(), category, content, is_pinned, req.params.id, req.session.user.user_id]
    );
    await queryDB(sql);
    res.json({ access: true, message: "อัปเดตสำเร็จ" });
  } catch (e) {
    res.status(500).json({ access: false, message: "ไม่สามารถอัปเดตได้" });
  }
});

// 17. ปักหมุด/ยกเลิกปักหมุด (Toggle Pin)
app.patch("/workout-notes/:id/pin", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const { is_pinned } = req.body;
    const sql = mysql.format(
      "UPDATE workout_notes SET is_pinned = ? WHERE note_id = ? AND user_id = ?",
      [is_pinned, req.params.id, req.session.user.user_id]
    );
    await queryDB(sql);
    res.json({ access: true, message: "เปลี่ยนสถานะปักหมุดสำเร็จ" });
  } catch (e) {
    res.status(500).json({ access: false, message: "เปลี่ยนสถานะปักหมุดไม่สำเร็จ" });
  }
});

// 18. ลบบบันทึกตารางฝึก
app.delete("/workout-notes/:id", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const sql = mysql.format(
      "DELETE FROM workout_notes WHERE note_id = ? AND user_id = ?",
      [req.params.id, req.session.user.user_id]
    );
    await queryDB(sql);
    res.json({ access: true, message: "ลบสำเร็จ" });
  } catch (e) {
    res.status(500).json({ access: false, message: "ไม่สามารถลบได้" });
  }
});

// ==================== API ระบบแผนที่ยิม (Gyms) ====================

// 19. ดึงข้อมูลยิมทั้งหมด
app.get("/gyms", async (req, res) => {
  try {
    const gyms = await queryDB("SELECT * FROM gyms ORDER BY gym_id ASC");
    res.json({ access: true, gyms });
  } catch (e) {
    res.status(500).json({ access: false, message: "ไม่สามารถโหลดข้อมูลยิมได้" });
  }
});

// ==================== API ระบบเพื่อน (Friends) ====================

// 20. ดึงรายชื่อเพื่อนทั้งหมด
app.get("/friends", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const userId = req.session.user.user_id;
    const sql = mysql.format(
      `SELECT f.friendship_id, f.status, u.user_id, u.username, u.avatar_url, u.last_active_at
       FROM friends f
       JOIN users u ON (u.user_id = IF(f.user_id = ?, f.friend_id, f.user_id))
       WHERE (f.user_id = ? OR f.friend_id = ?)`,
      [userId, userId, userId]
    );
    const friends = await queryDB(sql);
    res.json({ access: true, friends });
  } catch (e) {
    res.status(500).json({ access: false, message: "ไม่สามารถโหลดรายชื่อเพื่อนได้" });
  }
});

// 21. เพิ่มเพื่อนจากชื่อผู้ใช้
app.post("/friends/request", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const userId = req.session.user.user_id;
    const { targetUsername } = req.body;

    const users = await queryDB(mysql.format("SELECT user_id FROM users WHERE username = ?", [targetUsername]));
    if (users.length === 0) return res.status(404).json({ access: false, message: "ไม่พบชื่อผู้ใช้นี้" });

    const friendId = users[0].user_id;
    if (friendId === userId) return res.status(400).json({ access: false, message: "ไม่สามารถแอดตัวเองได้" });

    await queryDB(
      mysql.format("INSERT INTO friends (user_id, friend_id, status) VALUES (?, ?, 'accepted')", [userId, friendId])
    );

    await queryDB(
      mysql.format("INSERT INTO notifications (user_id, actor_id, type, message) VALUES (?, ?, 'friend', ?)", [
        friendId,
        userId,
        `${req.session.user.username} ได้เพิ่มคุณเป็นเพื่อน`,
      ])
    );

    res.status(201).json({ access: true, message: "เพิ่มเพื่อนสำเร็จ" });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ access: false, message: "เป็นเพื่อนกันอยู่แล้ว" });
    res.status(500).json({ access: false, message: "เพิ่มเพื่อนไม่สำเร็จ" });
  }
});

// ==================== API ระบบแชท (Chat) ====================

// 22. ดึงประวัติแชทกับเพื่อน 1 คน
app.get("/chat/:friendId", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const myId = req.session.user.user_id;
    const friendId = req.params.friendId;

    const sql = mysql.format(
      `SELECT * FROM chat_messages
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY created_at ASC`,
      [myId, friendId, friendId, myId]
    );
    const messages = await queryDB(sql);
    res.json({ access: true, messages });
  } catch (e) {
    res.status(500).json({ access: false, message: "โหลดข้อความไม่สำเร็จ" });
  }
});

// 23. ส่งข้อความหาเพื่อน
app.post("/chat/:friendId", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const myId = req.session.user.user_id;
    const friendId = req.params.friendId;
    const { message_text } = req.body;

    if (!message_text || !message_text.trim()) {
      return res.status(400).json({ access: false, message: "กรุณาพิมพ์ข้อความ" });
    }

    await queryDB(
      mysql.format("INSERT INTO chat_messages (sender_id, receiver_id, message_text) VALUES (?, ?, ?)", [
        myId,
        friendId,
        message_text.trim(),
      ])
    );
    res.status(201).json({ access: true, message: "ส่งข้อความสำเร็จ" });
  } catch (e) {
    res.status(500).json({ access: false, message: "ส่งข้อความไม่สำเร็จ" });
  }
});

// ==================== API ระบบแจ้งเตือน (Notifications) ====================

// 24. ดึงการแจ้งเตือนทั้งหมดของตัวเอง
app.get("/notifications", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    const sql = mysql.format(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
      [req.session.user.user_id]
    );
    const notifications = await queryDB(sql);
    res.json({ access: true, notifications });
  } catch (e) {
    res.status(500).json({ access: false, message: "โหลดการแจ้งเตือนไม่สำเร็จ" });
  }
});

// 25. กดอ่านแจ้งเตือนทั้งหมด
app.patch("/notifications/read-all", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    await queryDB(
      mysql.format("UPDATE notifications SET is_read = TRUE WHERE user_id = ?", [req.session.user.user_id])
    );
    res.json({ access: true, message: "อ่านทั้งหมดแล้ว" });
  } catch (e) {
    res.status(500).json({ access: false, message: "อัปเดตไม่สำเร็จ" });
  }
});

// 26. ล้างการแจ้งเตือนทั้งหมด
app.delete("/notifications", async (req, res) => {
  if (!req.session.user) return res.status(401).json({ access: false, message: "Unauthorized" });
  try {
    await queryDB(
      mysql.format("DELETE FROM notifications WHERE user_id = ?", [req.session.user.user_id])
    );
    res.json({ access: true, message: "ล้างการแจ้งเตือนแล้ว" });
  } catch (e) {
    res.status(500).json({ access: false, message: "ล้างข้อมูลไม่สำเร็จ" });
  }
});

// ==================== REAL-TIME CHAT (SOCKET.IO) ====================
io.on("connection", (socket) => {
  const sessionUser = socket.request.session?.user;
  if (!sessionUser) {
    socket.disconnect();
    return;
  }

  const myUserId = Number(sessionUser.user_id);
  socket.join(`user_${myUserId}`);

  socket.on("chat:send", async (payload, callback) => {
    try {
      const friendId = Number(payload?.receiver_id);
      const text = String(payload?.message_text || "").trim();

      if (!friendId || !text) {
        if (callback) callback({ access: false, message: "ข้อมูลข้อความไม่ครบถ้วน" });
        return;
      }

      const insertSql = mysql.format(
        "INSERT INTO chat_messages (sender_id, receiver_id, message_text) VALUES (?, ?, ?)",
        [myUserId, friendId, text]
      );
      const result = await queryDB(insertSql);

      const savedMessage = {
        message_id: result.insertId,
        sender_id: myUserId,
        receiver_id: friendId,
        message_text: text,
        is_read: false,
        created_at: new Date().toISOString(),
      };

      io.to(`user_${friendId}`).emit("chat:receive", savedMessage);
      io.to(`user_${myUserId}`).emit("chat:receive", savedMessage);

      if (callback) callback({ access: true, message: savedMessage });
    } catch (err) {
      console.error("Socket chat:send error:", err);
      if (callback) callback({ access: false, message: "ส่งข้อความไม่สำเร็จ" });
    }
  });
});

// ==================== SERVER START ====================
server.listen(port, host, () => {
  console.log(`Server + Socket.IO รันอยู่ที่ http://${host}:${port}`);
});

// --- ฟังก์ชันเข้ารหัสและตรวจสอบรหัสผ่าน ---
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  return salt + ":" + hash.toString("hex");
}

async function checkPassword(password, savedPassword) {
  const [salt, stored] = savedPassword.split(":");
  if (!stored) return false;
  const hash = await scrypt(password, salt, 64);
  const expected = Buffer.from(stored, "hex");
  return expected.length === hash.length && crypto.timingSafeEqual(expected, hash);
}