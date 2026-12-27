"use server";

import { createClient } from "@/utils/supabase/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export type ThemePreference = "dark" | "light" | "system";

/**
 * Returns the logged-in user's theme from the users table, or null if not
 * authenticated. Used by <ThemeSync /> to push the DB preference into
 * localStorage on login (so a new account's theme overrides the browser's).
 */
export async function getMyTheme(): Promise<ThemePreference | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const [row] = await db
    .select({ theme: users.theme })
    .from(users)
    .where(eq(users.authId, user.id))
    .limit(1);

  if (!row || (row.theme !== "dark" && row.theme !== "light" && row.theme !== "system")) {
    return null;
  }

  return row.theme;
}

export async function updateTheme(theme: "dark" | "light") {
  if (theme !== "dark" && theme !== "light") {
    return { error: "Invalid theme" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  await db.update(users).set({ theme }).where(eq(users.authId, user.id));
  revalidatePath("/", "layout");

  return { error: null };
}
