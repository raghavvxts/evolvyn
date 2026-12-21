import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createCookieClient,
  boundedFetch,
  postgrestOptions,
  type SessionCookieAdapter,
} from "../server/cookie-client";
import { verifyUser } from "../server/verified-user";
import { notificationDefaults } from "../domains/notifications/schemas";
import type { AuthFixtures } from "./fixtures";
import type { hostedTargetConfig } from "./target";
export async function verifyHostedAuth(
  target: ReturnType<typeof hostedTargetConfig>,
  fixtures: AuthFixtures,
  report: (stage: string) => void,
) {
  let stage = "password_sign_in";
  let failed = false;
  let cleanupFailed = false;
  const jar = new Map<string, string>();
  const cookies: SessionCookieAdapter = {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (values) => {
      for (const c of values) {
        assert.equal(c.options.httpOnly, true);
        assert.equal(c.options.secure, true);
        assert.equal(c.options.sameSite, "lax");
        if (c.options.maxAge === 0) jar.delete(c.name);
        else jar.set(c.name, c.value);
      }
    },
  };
  const alice = createCookieClient(target.url, target.publishable, cookies);
  const bob = createClient(target.url, target.publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: postgrestOptions,
    global: { fetch: boundedFetch() },
  });
  const clients: [SupabaseClient, SupabaseClient] = [alice, bob];
  const signedIn = new Set<SupabaseClient>();
  try {
    for (let i = 0; i < clients.length; i++) {
      const client = clients[i]!;
      const fixture = fixtures[i]!;
      const result = await client.auth.signInWithPassword({
        email: fixture.email,
        password: fixture.password,
      });
      // Track any issued session before identity assertions so failure cleanup revokes it.
      if (result.data.session) signedIn.add(client);
      assert.equal(result.error, null);
      assert.equal(result.data.user?.id, fixture.id);
      assert.ok(result.data.session?.access_token);
      assert.equal((await verifyUser(client.auth)).id, fixture.id);
      const claims = await client.auth.getClaims();
      assert.equal(claims.error, null);
      assert.equal(claims.data?.claims.sub, fixture.id);
      assert.equal(claims.data?.claims.role, "authenticated");
    }
    assert.ok(jar.size > 0);
    report(stage);
    stage = "restored_ssr_session";
    const restored = createCookieClient(
      target.url,
      target.publishable,
      cookies,
    );
    assert.equal((await verifyUser(restored.auth)).id, fixtures[0]!.id);
    report(stage);
    stage = "jwt_owner_rpc_and_rls";
    const settings = structuredClone(notificationDefaults); // No channel activation.
    const saved = await alice
      .rpc("update_notification_preferences", {
        p_expected_version: 0,
        p_settings: settings,
      })
      .single();
    assert.equal(saved.error, null);
    const pref = z
      .object({ user_id: z.uuid(), version: z.coerce.number() })
      .parse(saved.data);
    assert.equal(pref.user_id, fixtures[0]!.id);
    assert.equal(pref.version, 1);
    const bound = await alice
      .rpc("set_notification_destination", {
        p_channel: "email",
        p_expected_version: 0,
        p_action: "bind_email",
      })
      .single();
    assert.equal(bound.error, null);
    assert.equal(
      z.object({ address: z.email() }).parse(bound.data).address,
      fixtures[0]!.email,
    );
    const config = await alice
      .rpc("save_module_config", {
        p_module_id: "briefing",
        p_config: {
          enabled: true,
          notifications: { telegram: false, email: false },
        },
      })
      .single();
    assert.equal(config.error, null);
    assert.equal(
      z.object({ user_id: z.uuid() }).parse(config.data).user_id,
      fixtures[0]!.id,
    );
    for (let i = 0; i < 2; i++) {
      const queued = await alice.rpc("enqueue_module_job", {
        p_module_id: "briefing",
        p_idempotency_key: randomUUID(),
      });
      assert.equal(queued.error, null);
      z.uuid().parse(queued.data);
    }
    for (const table of [
      "notification_preferences",
      "notification_destinations",
      "module_configs",
      "jobs",
    ]) {
      const own = await restored
        .from(table)
        .select("user_id")
        .eq("user_id", fixtures[0]!.id);
      assert.equal(own.error, null);
      assert.ok(own.data?.length);
      const other = await bob
        .from(table)
        .select("user_id")
        .eq("user_id", fixtures[0]!.id);
      assert.equal(other.error, null);
      assert.equal(other.data?.length, 0);
    }
    const direct = await alice
      .from("notification_destinations")
      .update({ address: "forged@example.invalid" })
      .eq("user_id", fixtures[0]!.id);
    assert.equal(direct.error?.code, "42501");
    const worker = await alice.rpc("claim_jobs", {
      p_limit: 1,
      p_lease_seconds: 60,
    });
    assert.equal(worker.error?.code, "42501");
    report(stage);
    stage = "concurrent_version_writes";
    const raced = await Promise.all([
      alice.rpc("update_notification_preferences", {
        p_expected_version: 1,
        p_settings: { ...settings, paused: true },
      }),
      restored.rpc("update_notification_preferences", {
        p_expected_version: 1,
        p_settings: settings,
      }),
    ]);
    assert.equal(raced.filter((r) => !r.error).length, 1);
    assert.equal(
      raced.filter((r) => r.error?.message === "version_conflict").length,
      1,
    );
    const final = await alice
      .from("notification_preferences")
      .select("version")
      .single();
    assert.equal(final.error, null);
    assert.equal(Number(final.data?.version), 2);
    report(stage);
    stage = "refresh_and_signout";
    for (const client of clients) {
      const refreshed = await client.auth.refreshSession();
      assert.equal(refreshed.error, null);
      assert.ok(refreshed.data.session?.refresh_token);
      const refreshToken = refreshed.data.session.refresh_token;
      const out = await client.auth.signOut({ scope: "global" });
      assert.equal(out.error, null);
      signedIn.delete(client);
      const denied = await client.auth.refreshSession({
        refresh_token: refreshToken,
      });
      assert.ok(denied.error);
      assert.equal(denied.data.session, null);
    }
    report(stage);
  } catch {
    failed = true;
  } finally {
    for (const client of signedIn) {
      try {
        const out = await client.auth.signOut({ scope: "global" });
        if (out.error) cleanupFailed = true;
      } catch {
        cleanupFailed = true;
      }
    }
    jar.clear();
  }
  if (cleanupFailed) throw new Error("hosted_session_cleanup_failed");
  if (failed) throw new Error(`hosted_auth_failed:${stage}`);
  report("session_cleanup");
}
