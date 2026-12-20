
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function AICheckPage() {
  const [result, setResult] = useState("Ready to test Gemini integration.");
  const [loading, setLoading] = useState(false);

  async function testGemini() {
    setLoading(true);
    setResult("Checking Supabase session...");

    try {
      const supabase = createClient();

      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) throw error;

      if (!session?.access_token) {
        setResult("No active session. Please log in first.");
        return;
      }

      setResult("Sending authenticated request to Gemini...");

      const response = await fetch(
        "http://127.0.0.1:8002/api/v1/ai/generate",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt:
              "Reply with exactly: AWAAM SAATHI Gemini integration is working.",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setResult(`Request failed (${response.status}): ${data.detail ?? "Unknown error"}`);
        return;
      }

      setResult(
        `SUCCESS: Gemini integration is working!\n\nModel: ${data.model}\n\nAI Response:\n${data.response}`
      );
    } catch (error) {
      setResult(
        error instanceof Error
          ? `Error: ${error.message}`
          : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ padding: 40, fontFamily: "Arial, sans-serif" }}>
      <h1>AWAAM SAATHI â€” Gemini Integration Test</h1>

      <button
        onClick={testGemini}
        disabled={loading}
        style={{ padding: "12px 20px", marginTop: 20 }}
      >
        {loading ? "Testing..." : "Test Gemini AI"}
      </button>

      <pre style={{ marginTop: 24, whiteSpace: "pre-wrap" }}>
        {result}
      </pre>
    </main>
  );
}

