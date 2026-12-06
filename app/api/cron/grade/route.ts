import { createHash, timingSafeEqual } from "node:crypto";
import { runGradingWorker, sweepGradingQueue } from "@/lib/db/grading";
import { sweepStudyPlans } from "@/lib/plan/worker";

// The worker may call slow free-tier models; Vercel Hobby allows up to 60s.
export const maxDuration = 60;

function sameSecret(given: string, expected: string): boolean {
  // Hashing first gives equal-length buffers, so the comparison is constant-time.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * Scheduled sweep: requeues failed or stuck grading jobs and grades what is
 * queued, then writes one waiting study plan. Called by Vercel Cron (daily) and GitHub Actions (every 10 minutes)
 * with "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const header = request.headers.get("authorization") ?? "";
  if (!sameSecret(header, `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const sweep = await sweepGradingQueue();
  const run = await runGradingWorker({ maxJobs: 5, deadlineMs: 40_000 });
  const plans = await sweepStudyPlans(1);
  return Response.json({
    ...sweep,
    graded: run.outcomes.filter((o) => o === "done").length,
    failed: run.outcomes.filter((o) => o === "failed").length,
    ...plans,
  });
}
