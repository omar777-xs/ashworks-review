// Sends one notification as a push to every device the person turned notifications on for
//. Called only by the database trigger private.push_notification(), which
// sends the shared secret; secrets: PUSH_HOOK_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

// The same words as the bell (messages/ar.json, Notifications.types).
const TITLES: Record<string, string> = {
  task_assigned: "مهمة جديدة اتسندت ليك",
  task_review: "مهمة مستنية مراجعة",
  task_approved: "مهمتك اتعتمدت",
  task_changes: "مطلوب تعديلات على مهمتك",
  deduction: "اتسجّل عليك خصم",
  absence: "اتسجّل غياب",
  task_comment: "تعليق جديد على مهمة",
  task_overdue: "مهمة عدّى ميعادها ولسه ماخلصتش",
  staff_request: "طلب جديد من موظف",
  request_update: "اتردّ على طلبك",
  announcement: "إعلان جديد",
};

webpush.setVapidDetails(
  "mailto:admin@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.headers.get("x-push-secret") !== Deno.env.get("PUSH_HOOK_SECRET")) {
    return new Response("forbidden", { status: 403 });
  }
  const { notification_id } = await req.json().catch(() => ({}));
  if (typeof notification_id !== "string") {
    return new Response("bad request", { status: 400 });
  }

  const { data: n } = await db
    .from("notifications")
    .select("id, profile_id, type, body")
    .eq("id", notification_id)
    .maybeSingle();
  if (!n) return new Response("not found", { status: 404 });

  const { data: devices } = await db
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("profile_id", n.profile_id)
    .limit(20);

  // Opening it goes through the page that marks it read and then shows what it is about.
  const payload = JSON.stringify({
    title: TITLES[n.type] ?? "ASHWORKS",
    body: n.body ?? "",
    url: `/ar/notifications/${n.id}`,
  });

  let sent = 0;
  for (const d of devices ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        payload,
        // Waits for a device that is off or offline: 4 weeks, the most push services keep it.
        { TTL: 60 * 60 * 24 * 28 },
      );
      sent++;
    } catch (e) {
      // The browser dropped this subscription (uninstalled, permission removed): forget it.
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await db.from("push_subscriptions").delete().eq("id", d.id);
      }
    }
  }
  return Response.json({ sent });
});
