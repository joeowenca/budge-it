"use server";

import { createClient } from "@/utils/supabase/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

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
