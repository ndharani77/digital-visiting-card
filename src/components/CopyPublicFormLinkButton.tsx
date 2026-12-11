"use client";

import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";

export default function CopyPublicFormLinkButton() {
  const [copying, setCopying] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const copiedMessageTimeout = useRef<number | null>(null);

  useEffect(() => () => {
    if (copiedMessageTimeout.current !== null) window.clearTimeout(copiedMessageTimeout.current);
  }, []);

  async function copyFormLink() {
    if (copiedMessageTimeout.current !== null) window.clearTimeout(copiedMessageTimeout.current);
    copiedMessageTimeout.current = null;
    setCopying(true);
    setStatus("");
    setError("");
    try {
      const response = await fetch("/api/company/card-form-link", { method: "POST" });
      const result: unknown = await response.json();
      const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
        ? result.message
        : "Unable to create a public card form link.";
      if (!response.ok) throw new Error(message);
      if (!result || typeof result !== "object" || !("identifier" in result) || typeof result.identifier !== "string") {
        throw new Error("Public card form link response is invalid.");
      }

      const link = new URL(`/f/${encodeURIComponent(result.identifier)}`, window.location.origin).toString();
      try {
        await navigator.clipboard.writeText(link);
      } catch {
        const input = document.createElement("textarea");
        input.value = link;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand("copy");
        input.remove();
        if (!copied) throw new Error("The form link was created, but could not be copied.");
      }
      setStatus("Copied!");
      copiedMessageTimeout.current = window.setTimeout(() => {
        setStatus("");
        copiedMessageTimeout.current = null;
      }, 1000);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : "Unable to copy the form link.");
    } finally {
      setCopying(false);
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => { void copyFormLink(); }}
        disabled={copying}
        className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Copy size={17} />
        {copying ? "Copying..." : "Form link"}
      </button>
      {(status || error) && (
        <span role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-200" : "text-blue-100"}`}>
          {error || status}
        </span>
      )}
    </div>
  );
}
