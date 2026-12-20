import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { z } from "zod";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { notificationDefaults } from "../domains/notifications/schemas";
import { boundedFetch, postgrestOptions } from "../server/cookie-client";
export function hostedVerificationConfig(
  env: Record<string, string | undefined>,
) {
  const ref = env.HOSTED_VERIFY_PROJECT_REF;
  if (
    !ref ||
    !/^[a-z]{20}$/.test(ref) ||
    env.HOSTED_VERIFY_DISPOSABLE !== "true" ||
    env.SUPABASE_URL !== `https://${ref}.supabase.co` ||
    !env.SUPABASE_PUBLISHABLE_KEY ||
    !env.SUPABASE_SECRET_KEY
  )
    throw new Error("hosted_configuration_required");
  return {
    url: env.SUPABASE_URL,
    ref,
    publishable: env.SUPABASE_PUBLISHABLE_KEY,
    secret: env.SUPABASE_SECRET_KEY,
  };
}
export async function verifyHosted(
  config: ReturnType<typeof hostedVerificationConfig>,
  report: (stage: string) => void,
) {
  let stage = "initialize";
  const options = {
    auth: { persistSession: false, autoRefreshToken: false },
    db: postgrestOptions,
    global: { fetch: boundedFetch() },
  };
  const admin = createClient(config.url, config.secret, options);
  const anonymous = createClient(config.url, config.publishable, options);
  const fixtures: { id: string; client: SupabaseClient; signedIn: boolean }[] =
    [];
  let failure = false;
  let cleanupFailed = false;
  try {
    stage = "auth_fixtures";
    for (let i = 0; i < 2; i++) {
      const email = `lifeos-verification-${randomUUID()}@example.invalid`;
      const password = randomBytes(32).toString("base64url");
      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      assert.equal(created.error, null);
      assert.ok(created.data.user);
      const client = createClient(config.url, config.publishable, options);
      fixtures.push({ id: created.data.user.id, client, signedIn: false }); // Track before login so cleanup covers failures.
      const signed = await client.auth.signInWithPassword({ email, password });
      assert.equal(signed.error, null);
      assert.equal(signed.data.user?.id, created.data.user.id);
      fixtures.at(-1)!.signedIn = true;
      const verified = await client.auth.getUser();
      assert.equal(verified.error, null);
      assert.equal(verified.data.user?.id, created.data.user.id);
    }
    report(stage);
    const alice = fixtures[0]!;
    const bob = fixtures[1]!;
    stage = "owner_preferences_destinations";
    const settings = structuredClone(notificationDefaults);
    settings.channels.email.enabled = true;
    settings.channels.email.frequency = "immediate";
    const saved = await alice.client
      .rpc("update_notification_preferences", {
        p_expected_version: 0,
        p_settings: settings,
      })
      .single();
    assert.equal(saved.error, null);
    const savedRow = z
      .object({
        user_id: z.uuid(),
        version: z.coerce.number().int().positive(),
      })
      .parse(saved.data);
    assert.equal(savedRow.user_id, alice.id);
    assert.equal(savedRow.version, 1);
    const stale = await alice.client.rpc("update_notification_preferences", {
      p_expected_version: 0,
      p_settings: settings,
    });
    assert.ok(stale.error);
    const bound = await alice.client
      .rpc("set_notification_destination", {
        p_channel: "email",
        p_expected_version: 0,
        p_action: "bind_email",
      })
      .single();
    assert.equal(bound.error, null);
    const boundRow = z
      .object({
        id: z.uuid(),
        user_id: z.uuid(),
        verification_source: z.literal("supabase_auth"),
      })
      .parse(bound.data);
    assert.equal(boundRow.user_id, alice.id);
    report(stage);
    stage = "job_event_outbox";
    const module = await alice.client.rpc("save_module_config", {
      p_module_id: "briefing",
      p_config: {
        enabled: true,
        notifications: { email: true, telegram: false },
      },
    });
    assert.equal(module.error, null);
    const queued = await alice.client.rpc("enqueue_module_job", {
      p_module_id: "briefing",
      p_idempotency_key: randomUUID(),
    });
    assert.equal(queued.error, null);
    const claimed = await admin.rpc("claim_jobs", {
      p_limit: 1,
      p_lease_seconds: 60,
    });
    assert.equal(claimed.error, null);
    const job = claimed.data?.[0];
    assert.ok(job);
    assert.equal(job.user_id, alice.id);
    assert.equal(job.id, queued.data);
    const effects = {
      p_job_id: job.id,
      p_lease_token: job.lease_token,
      p_outcome: "succeeded",
      p_summary: "Synthetic verification fixture",
      p_data: { fixture: true },
      p_events: [
        {
          key: "hosted-check",
          type: "module.finding",
          version: 1,
          correlationKey: randomUUID(),
          payload: {
            subject: "Synthetic hosted verification",
            details: "Fixture only; no provider request",
            severity: "informational",
            notify: true,
          },
        },
      ],
    };
    const staleCompletion = await admin.rpc("complete_job", {
      ...effects,
      p_lease_token: randomUUID(),
    });
    assert.equal(staleCompletion.error, null);
    assert.equal(staleCompletion.data, false);
    const completed = await admin.rpc("complete_job", effects);
    assert.equal(completed.error, null);
    assert.equal(completed.data, true);
    const receipt = await admin.rpc("claim_domain_consumptions", {
      p_limit: 1,
      p_lease_seconds: 60,
    });
    assert.equal(receipt.error, null);
    assert.ok(receipt.data?.[0]);
    assert.equal(receipt.data[0].user_id, alice.id);
    const consumed = await admin.rpc("finish_domain_consumption", {
      p_id: receipt.data[0].id,
      p_token: receipt.data[0].lease_token,
      p_success: true,
    });
    assert.equal(consumed.error, null);
    assert.equal(consumed.data, true);
    const deliveries = await admin.rpc("claim_notification_deliveries", {
      p_limit: 1,
      p_lease_seconds: 60,
    });
    assert.equal(deliveries.error, null);
    const delivery = deliveries.data?.[0];
    assert.ok(delivery);
    assert.equal(delivery.user_id, alice.id);
    assert.equal(delivery.destination.id, boundRow.id);
    const checked = await admin.rpc("check_notification_delivery", {
      p_id: delivery.id,
      p_token: delivery.lease_token,
    });
    assert.equal(checked.error, null);
    assert.equal(checked.data.action, "send");
    // No external network send and no invented provider receipt.
    const blocked = await admin.rpc("finish_notification_delivery", {
      p_id: delivery.id,
      p_token: delivery.lease_token,
      p_outcome: "blocked",
      p_error_code: "provider_not_configured",
    });
    assert.equal(blocked.error, null);
    assert.equal(blocked.data, true);
    report(stage);
    stage = "rls_and_rpc_boundaries";
    for (const table of [
      "notification_preferences",
      "notification_destinations",
      "module_configs",
      "jobs",
      "executions",
      "module_results",
      "domain_events",
      "domain_event_consumptions",
      "domain_event_attempts",
      "notification_events",
      "notification_event_sources",
      "notification_deliveries",
      "notification_delivery_attempts",
    ]) {
      const own = await alice.client
        .from(table)
        .select("user_id")
        .eq("user_id", alice.id);
      assert.equal(own.error, null);
      assert.ok(own.data?.length, table);
      const foreign = await bob.client
        .from(table)
        .select("user_id")
        .eq("user_id", alice.id);
      assert.equal(foreign.error, null);
      assert.equal(foreign.data?.length, 0, table);
    }
    for (const table of [
      "notification_preferences",
      "notification_destinations",
      "notification_digests",
      "notification_digest_items",
    ]) {
      const direct = await alice.client
        .from(table)
        .delete()
        .eq("user_id", alice.id);
      assert.ok(direct.error, table);
      const anon = await anonymous.from(table).select("*").limit(1);
      assert.ok(anon.error, table);
      const service = await admin.from(table).select("*").limit(1);
      assert.ok(service.error, table);
    }
    const foreignRetry = await bob.client.rpc("retry_notification_delivery", {
      p_id: delivery.id,
    });
    assert.ok(foreignRetry.error);
    const workerDenied = await alice.client.rpc(
      "claim_notification_deliveries",
      { p_limit: 1, p_lease_seconds: 60 },
    );
    assert.ok(workerDenied.error);
    const forged = await alice.client
      .from("notification_destinations")
      .update({ address: "forged@example.invalid" })
      .eq("user_id", alice.id);
    assert.ok(forged.error);
    report(stage);
  } catch {
    failure = true;
  } finally {
    // Revoke fixture sessions before deletion; never delete unrelated accounts.
    for (const fixture of fixtures.reverse()) {
      if (fixture.signedIn)
        try {
          const out = await fixture.client.auth.signOut({ scope: "global" });
          if (out.error) cleanupFailed = true;
        } catch {
          cleanupFailed = true;
        }
      try {
        const removed = await admin.auth.admin.deleteUser(fixture.id);
        if (removed.error) cleanupFailed = true;
      } catch {
        cleanupFailed = true;
      }
    }
  }
  if (cleanupFailed) throw new Error("hosted_fixture_cleanup_failed");
  if (failure) throw new Error(`hosted_verification_failed:${stage}`);
  report("fixture_cleanup");
}
