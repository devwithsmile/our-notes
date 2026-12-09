import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import {
  ApiError,
  checkWriteRequest,
  readBytes,
  readJson,
} from "./security.mjs";

export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

export async function audioStore(store) {
  if (store.kind === "mongodb") {
    const { mongoCollection } = await import("./mongo.mjs");
    const collection = await mongoCollection("sangeet_audio");
    return {
      put: (id, bytes) => collection.insertOne({ _id: id, bytes }),
      async get(id) {
        const file = await collection.findOne({ _id: id });
        return file ? Buffer.from(file.bytes.buffer) : null;
      },
      remove: (id) => collection.deleteOne({ _id: id }),
    };
  }
  if (store.kind !== "local" || !store.mediaDirectory || process.env.VERCEL)
    throw new ApiError(503, "Audio uploads require MongoDB storage.");
  return {
    async put(id, bytes) {
      await mkdir(store.mediaDirectory, { recursive: true, mode: 0o700 });
      await writeFile(join(store.mediaDirectory, id), bytes, {
        flag: "wx",
        mode: 0o600,
      });
    },
    async get(id) {
      try {
        return await readFile(join(store.mediaDirectory, id));
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
    },
    async remove(id) {
      await unlink(join(store.mediaDirectory, id)).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    },
  };
}

function audioType(bytes, name) {
  const text = (start, end) => bytes.toString("ascii", start, end);
  if (
    /\.mp3$/i.test(name) &&
    (text(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))
  )
    return "audio/mpeg";
  if (/\.wav$/i.test(name) && text(0, 4) === "RIFF" && text(8, 12) === "WAVE")
    return "audio/wav";
  if (/\.m4a$/i.test(name) && text(4, 8) === "ftyp") return "audio/mp4";
  if (/\.ogg$/i.test(name) && text(0, 4) === "OggS") return "audio/ogg";
  throw new ApiError(400, "Choose an MP3, WAV, M4A, or OGG audio file.");
}

export async function removeAudio(store, id) {
  if (!id) return;
  // Cleanup must not turn a successfully saved list change into a failed response.
  try {
    await (await audioStore(store)).remove(id);
  } catch {
    console.error("[Our Notes] Audio cleanup failed.");
  }
}

export async function handleAudio(request, { store, id, userForState }) {
  const method = request.method;
  const initial = await store.read();
  const findEntry = (state) => {
    const entry = (state.sangeet || []).find((entry) => entry.id === id);
    if (!entry) throw new ApiError(404, "This performance no longer exists.");
    return entry;
  };
  if (method === "GET" || method === "HEAD") {
    const { audio } = findEntry(initial);
    if (
      !audio ||
      (new URL(request.url).searchParams.has("v") &&
        new URL(request.url).searchParams.get("v") !== audio.id)
    )
      throw new ApiError(404, "No audio is attached to this performance.");
    const bytes = await (await audioStore(store)).get(audio.id);
    if (!bytes) throw new ApiError(404, "This audio is unavailable.");
    const headers = {
      "Content-Type": audio.type,
      "Cache-Control": "no-store",
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
    };
    let start = 0,
      end = bytes.length - 1,
      status = 200;
    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2]))
        return new Response(null, {
          status: 416,
          headers: { ...headers, "Content-Range": `bytes */${bytes.length}` },
        });
      start = match[1]
        ? Number(match[1])
        : Math.max(0, bytes.length - Number(match[2]));
      end = match[1] && match[2] ? Math.min(Number(match[2]), end) : end;
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start > end ||
        start >= bytes.length
      )
        return new Response(null, {
          status: 416,
          headers: { ...headers, "Content-Range": `bytes */${bytes.length}` },
        });
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${bytes.length}`;
    }
    headers["Content-Length"] = String(end - start + 1);
    return new Response(
      method === "HEAD" ? null : bytes.subarray(start, end + 1),
      { status, headers },
    );
  }
  if (!["POST", "DELETE"].includes(method))
    throw new ApiError(405, "Method not allowed.");
  checkWriteRequest(request);
  const authorize = (state) => {
    const user = userForState(state);
    if (!["owner", "writer"].includes(user?.role))
      throw new ApiError(403, "Only approved editors can change audio.");
    return user;
  };
  authorize(initial);
  const entry = findEntry(initial);
  let version, metadata, bytes;
  if (method === "POST") {
    version = Number(request.headers.get("x-notes-version"));
    let name;
    try {
      name = decodeURIComponent(request.headers.get("x-notes-filename") || "");
    } catch {
      throw new ApiError(400, "Invalid file name.");
    }
    name = name.split(/[\\/]/).pop().trim();
    if (!name || name.length > 160)
      throw new ApiError(400, "Choose a file name of 1–160 characters.");
    if (request.headers.get("content-type") !== "application/octet-stream")
      throw new ApiError(400, "Choose an audio file to upload.");
    if (Number(request.headers.get("content-length")) > MAX_AUDIO_BYTES)
      throw new ApiError(413, "Audio files must be 4 MB or smaller.");
    bytes = await readBytes(request, MAX_AUDIO_BYTES);
    if (!bytes.length) throw new ApiError(400, "This audio file is empty.");
    metadata = {
      id: randomUUID(),
      name,
      type: audioType(bytes, name),
      size: bytes.length,
    };
  } else {
    version = (await readJson(request)).version;
  }
  const checkVersion = (item) => {
    if (!Number.isInteger(version) || version < 1)
      throw new ApiError(400, "An entry version is required.");
    if (item.version !== version)
      throw new ApiError(
        409,
        "This performance changed on another device. Please try again.",
      );
  };
  checkVersion(entry);
  if (metadata) await (await audioStore(store)).put(metadata.id, bytes);
  let result;
  try {
    result = await store.update((state) => {
      const user = authorize(state);
      const current = findEntry(state);
      checkVersion(current);
      const previous = current.audio?.id;
      if (metadata) current.audio = metadata;
      else delete current.audio;
      current.version += 1;
      current.updated_by = user.id;
      current.updated_at = new Date().toISOString();
      return { previous };
    });
  } catch (error) {
    // Known rejected mutations never referenced the new file. Keep it on an
    // ambiguous provider error, which might have committed successfully.
    if (metadata && error instanceof ApiError)
      await removeAudio(store, metadata.id);
    throw error;
  }
  await removeAudio(store, result.previous);
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
