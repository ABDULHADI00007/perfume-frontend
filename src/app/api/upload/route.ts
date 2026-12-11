import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { env } from "@/config/environment";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB ceiling
const ALLOWED_ROLES = ["superadmin", "admin", "scent_specialist"];
const UPLOADED_FILENAME_REGEX = /^\d{10,}_[0-9a-f]{16}\.(jpg|jpeg|png|webp)$/i;

/**
 * Verifies admin authentication & product-management role against the backend auth service.
 * Returns null when authorized, or a NextResponse error when unauthorized.
 */
async function verifyAdminUploadAuth(request: NextRequest): Promise<NextResponse | null> {
  const cookieToken =
    request.cookies.get("admin_token")?.value ||
    request.cookies.get("perfume_auth_token")?.value;
  const authHeader = request.headers.get("authorization");
  const headerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const token = cookieToken || headerToken;

  if (!token) {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication required: Anonymous uploads are prohibited.",
      },
      { status: 401 }
    );
  }

  try {
    const authUrl = `${env.apiUrl}/auth/me`;
    const authRes = await fetch(authUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Cookie: `admin_token=${token}; perfume_auth_token=${token}`,
      },
      cache: "no-store",
    });

    if (!authRes.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication failed: Session is invalid or has expired.",
        },
        { status: 401 }
      );
    }

    const authData = await authRes.json();
    const user = authData?.data || authData?.user;

    if (!user || !ALLOWED_ROLES.includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Permission denied: Account lacks required product management authorization.",
        },
        { status: 403 }
      );
    }

    return null;
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication gateway unreachable. Upload aborted.",
      },
      { status: 503 }
    );
  }
}

/**
 * Validates magic bytes/file signatures to strictly permit only authentic raster images.
 * Explicitly rejects SVG, HTML, JavaScript, ELF/PE executables, and polyglots.
 */
function detectSafeImageSignature(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: ".png", mime: "image/png" };
  }

  // WEBP: RIFF .... WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: ".webp", mime: "image/webp" };
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Mandatory Authentication & Authorization Check
    const authError = await verifyAdminUploadAuth(request);
    if (authError) return authError;

    // 2. Parse and Validate Form Payload
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, message: "No file provided for upload." },
        { status: 400 }
      );
    }

    // 3. Strict File Size Validation
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "File exceeds the maximum permitted limit of 5 MB.",
        },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.length > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Buffer payload exceeds the maximum permitted limit of 5 MB.",
        },
        { status: 400 }
      );
    }

    // 4. File Signature & Magic Byte Verification (Rejects SVG, HTML, Scripts, Executables)
    const detected = detectSafeImageSignature(buffer);
    if (!detected) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid file format. Only verified binary JPEG, PNG, and WebP images are permitted (SVG and script formats are strictly rejected).",
        },
        { status: 400 }
      );
    }

    // 5. Try Cloudinary when real credentials are configured in environment
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const hasCloudinary =
      cloudName &&
      apiKey &&
      apiSecret &&
      !cloudName.startsWith("dummy_") &&
      !apiKey.startsWith("dummy_") &&
      !apiSecret.startsWith("dummy_");

    if (hasCloudinary) {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = "soulmate-scents/perfumes";
      const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto.createHash("sha1").update(signaturePayload).digest("hex");

      const cloudForm = new FormData();
      cloudForm.append("file", `data:${detected.mime};base64,${buffer.toString("base64")}`);
      cloudForm.append("api_key", apiKey);
      cloudForm.append("timestamp", String(timestamp));
      cloudForm.append("folder", folder);
      cloudForm.append("signature", signature);

      const cloudRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: cloudForm,
      });
      const cloudData = await cloudRes.json();

      if (!cloudRes.ok || !cloudData?.secure_url) {
        throw new Error(cloudData?.error?.message || "Cloudinary image upload failed");
      }

      return NextResponse.json({
        success: true,
        url: cloudData.secure_url,
        filename: cloudData.public_id,
        mimeType: detected.mime,
        size: buffer.length,
      });
    }

    // 6. Server-Controlled Filename & Path Traversal Prevention (local / writable VPS)
    const uploadDir = path.join(process.cwd(), "public", "images", "perfumes");
    const randomSuffix = crypto.randomBytes(8).toString("hex");
    const safeFilename = `${Date.now()}_${randomSuffix}${detected.ext}`;
    const targetPath = path.resolve(uploadDir, safeFilename);

    // Verify canonical path resides strictly inside uploadDir
    if (!targetPath.startsWith(path.resolve(uploadDir))) {
      return NextResponse.json(
        { success: false, message: "Security error: Path traversal detected." },
        { status: 400 }
      );
    }

    try {
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      fs.writeFileSync(targetPath, buffer);

      return NextResponse.json({
        success: true,
        url: `/api/uploads/${safeFilename}`,
        filename: safeFilename,
        mimeType: detected.mime,
        size: buffer.length,
      });
    } catch (fsErr: unknown) {
      const code = (fsErr as NodeJS.ErrnoException)?.code;
      // On serverless platforms like Vercel (/var/task is read-only EROFS), fall back to Data URL
      if (code === "EROFS" || code === "EACCES" || code === "EPERM" || process.env.VERCEL) {
        const dataUrl = `data:${detected.mime};base64,${buffer.toString("base64")}`;
        return NextResponse.json({
          success: true,
          url: dataUrl,
          filename: safeFilename,
          mimeType: detected.mime,
          size: buffer.length,
        });
      }
      throw fsErr;
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal image upload error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authError = await verifyAdminUploadAuth(request);
    if (authError) return authError;

    const rawUrl = request.nextUrl.searchParams.get("url") || "";
    const filename = path.basename(rawUrl.split("?")[0]);

    // Only permit deleting files generated by POST /api/upload (preserves built-in catalog assets)
    if (!filename || !UPLOADED_FILENAME_REGEX.test(filename)) {
      return NextResponse.json({ success: true, deleted: null });
    }

    const uploadDir = path.resolve(process.cwd(), "public", "images", "perfumes");
    const targetPath = path.resolve(uploadDir, filename);

    if (!targetPath.startsWith(uploadDir + path.sep)) {
      return NextResponse.json(
        { success: false, message: "Security error: Path traversal detected." },
        { status: 400 }
      );
    }

    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
      return NextResponse.json({ success: true, deleted: filename });
    }

    return NextResponse.json({ success: true, deleted: null });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal image delete error";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
