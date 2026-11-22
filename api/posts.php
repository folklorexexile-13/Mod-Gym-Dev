<?php
require_once "db.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    $stmt = $pdo->query("
        SELECT p.id, p.content, p.image_url, p.tag_gym, p.routine, p.created_at,
               u.display_name AS authorName, u.nametag,
               (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes
        FROM posts p
        JOIN users u ON p.user_id = u.id
        ORDER BY p.created_at DESC
    ");
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
    exit;
}

if ($method === "POST") {
    $user_id = $_POST["user_id"] ?? 1; // Replace with logged-in session user_id
    $content = trim($_POST["content"] ?? "");
    $tag_gym = trim($_POST["tag_gym"] ?? "");
    $routine = trim($_POST["routine"] ?? "");
    $image_url = null;

    // Handle optional image upload
    if (!empty($_FILES["photo"]["name"])) {
        $filename = time() . "_" . basename($_FILES["photo"]["name"]);
        $targetPath = "../uploads/" . $filename;
        if (move_uploaded_file($_FILES["photo"]["tmp_name"], $targetPath)) {
            $image_url = "uploads/" . $filename;
        }
    }

    $stmt = $pdo->prepare("
        INSERT INTO posts (user_id, content, image_url, tag_gym, routine)
        VALUES (?, ?, ?, ?, ?)
    ");
    $stmt->execute([$user_id, $content, $image_url, $tag_gym, $routine]);

    echo json_encode(["status" => "success", "post_id" => $pdo->lastInsertId()]);
    exit;
}