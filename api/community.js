import { put, list } from "@vercel/blob";

export const config = {
  api: { bodyParser: { sizeLimit: "4mb" } }
};

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    try {
      const { blobs } = await list({ prefix: "community/posts/", limit: 100 });
      const files = await Promise.all(
        blobs.map(async (blob) => {
          const response = await fetch(blob.url);
          if (!response.ok) return null;
          return response.json();
        })
      );
      const posts = files
        .filter(Boolean)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return res.status(200).json({ posts });
    } catch (error) {
      console.error("Community list error:", error);
      return res.status(500).json({ error: "Community storage is not connected yet." });
    }
  }

  if (req.method === "POST") {
    try {
      const { username, description, imageBase64, imageType } = req.body || {};

      if (typeof username !== "string" || !/^[A-Za-z0-9_]{3,16}$/.test(username.trim())) {
        return res.status(400).json({ error: "Use a Minecraft username with 3–16 letters, numbers or underscores." });
      }
      if (typeof description !== "string" || !description.trim() || description.length > 1000) {
        return res.status(400).json({ error: "Description is required and must be 1000 characters or fewer." });
      }
      if (!ALLOWED_TYPES[imageType] || typeof imageBase64 !== "string") {
        return res.status(400).json({ error: "Upload a JPG, PNG or WebP picture." });
      }

      const image = Buffer.from(imageBase64, "base64");
      if (!image.length || image.length > MAX_IMAGE_BYTES) {
        return res.status(400).json({ error: "Picture must be 3 MB or smaller." });
      }

      const id = crypto.randomUUID();
      const imageBlob = await put(
        `community/images/${id}.${ALLOWED_TYPES[imageType]}`,
        image,
        { access: "public", contentType: imageType, addRandomSuffix: false }
      );

      const post = {
        id,
        username: username.trim(),
        description: description.trim(),
        imageUrl: imageBlob.url,
        createdAt: new Date().toISOString()
      };

      await put(
        `community/posts/${id}.json`,
        JSON.stringify(post),
        { access: "public", contentType: "application/json", addRandomSuffix: false }
      );

      return res.status(201).json({ success: true, post });
    } catch (error) {
      console.error("Community publish error:", error);
      return res.status(500).json({ error: "Could not publish. Check that Vercel Blob storage is connected." });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
}
