"use client";
import { useEffect, useRef, useState } from "react";
import { Upload, LoaderCircle } from "lucide-react";

const maxSize = 4 * 1024 * 1024;
export default function AudioAttachment({
  entry,
  writable,
  disabled,
  refresh,
}) {
  const picker = useRef(null);
  const player = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  useEffect(() => {
    const pause = () => player.current?.pause();
    const other = (event) => {
      if (event.detail !== entry.id) pause();
    };
    document.addEventListener("sangeet-audio-play", other);
    const panel = player.current?.closest('[role="tabpanel"]');
    const observer = panel
      ? new MutationObserver(() => {
          if (panel.hidden) pause();
        })
      : null;
    if (panel)
      observer.observe(panel, {
        attributes: true,
        attributeFilter: ["hidden"],
      });
    return () => {
      document.removeEventListener("sangeet-audio-play", other);
      observer?.disconnect();
    };
  }, [entry.id, entry.audio?.id]);
  useEffect(() => {
    if (!busy) return;
    const guard = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [busy]);

  async function save(file) {
    if (busy || !writable || disabled) return;
    setError("");
    if (file && (file.size > maxSize || !file.size)) {
      setError(
        file.size
          ? `This file is ${(file.size / 1024 / 1024).toFixed(2)} MB. The limit is 4 MB. Export a smaller MP3 (for example at 256 kbps) and try again.`
          : "This file is empty. Choose an audio file.",
      );
      return;
    }
    if (file && !/\.(mp3|wav|m4a|ogg)$/i.test(file.name)) {
      setError("Choose an MP3, WAV, M4A, or OGG file.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/sangeet/${entry.id}/audio`, {
        method: file ? "POST" : "DELETE",
        headers: {
          "X-Notes-Request": "1",
          "Content-Type": file
            ? "application/octet-stream"
            : "application/json",
          ...(file
            ? {
                "X-Notes-Version": String(entry.version),
                "X-Notes-Filename": encodeURIComponent(file.name),
              }
            : {}),
        },
        body: file || JSON.stringify({ version: entry.version }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          result.error || "Audio could not be saved. Please try again.",
        );
      setRemoving(false);
      await refresh();
    } catch (error) {
      setError(error.message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="audio-attachment">
      {entry.audio && (
        <>
          <audio
            key={entry.audio.id}
            ref={player}
            controls
            preload="none"
            aria-label={`Audio for ${entry.name}`}
            src={`/api/sangeet/${entry.id}/audio?v=${entry.audio.id}`}
            onPlay={() =>
              document.dispatchEvent(
                new CustomEvent("sangeet-audio-play", { detail: entry.id }),
              )
            }
            onError={() =>
              setError(
                "This audio could not play. Try again or upload an MP3 version.",
              )
            }
          />
          <span className="audio-filename">{entry.audio.name}</span>
        </>
      )}
      {writable && (
        <div className="audio-actions">
          <input
            ref={picker}
            className="sr-only"
            type="file"
            accept=".mp3,.wav,.m4a,.ogg,audio/mpeg,audio/wav,audio/mp4,audio/ogg"
            aria-label={`Upload audio for ${entry.name}`}
            disabled={busy || disabled}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) save(file);
            }}
          />
          <button
            type="button"
            className="text-button"
            disabled={busy || disabled}
            onClick={() => picker.current?.click()}
          >
            {busy ? (
              <LoaderCircle size={14} className="spin" />
            ) : (
              <Upload size={14} />
            )}
            {busy
              ? "Saving audio…"
              : entry.audio
                ? "Replace audio"
                : "Upload audio (optional)"}
          </button>
          {entry.audio && !removing && (
            <button
              type="button"
              className="text-button muted"
              disabled={busy || disabled}
              onClick={() => setRemoving(true)}
            >
              Remove audio
            </button>
          )}
          {removing && (
            <>
              <span>Remove audio?</span>
              <button
                type="button"
                className="text-button danger"
                disabled={busy || disabled}
                onClick={() => save(null)}
              >
                Yes
              </button>
              <button
                type="button"
                className="text-button muted"
                disabled={busy}
                onClick={() => setRemoving(false)}
              >
                Cancel
              </button>
            </>
          )}
          <small>MP3, M4A, WAV or OGG · up to 4 MB</small>
        </div>
      )}
      {error && (
        <p className="audio-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
