"use server";

import { createClient } from "@/utils/supabase/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

const emailSchema = z.string().email("Invalid email address");

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one capital letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

const signinSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().optional(),
});

export async function signIn(formData: FormData) {
  const rawFormData = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  };

  // Validate input
  const validationResult = signinSchema.safeParse(rawFormData);
  if (!validationResult.success) {
    return {
      error: validationResult.error.issues[0]?.message || "Invalid input",
    };
  }

  const { email, password } = validationResult.data;

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function signUp(formData: FormData) {
  const rawFormData = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
    name: formData.get("name")?.toString() || undefined,
  };

  // Validate input
  const validationResult = signupSchema.safeParse(rawFormData);
  if (!validationResult.success) {
    return {
      error: validationResult.error.issues[0]?.message || "Invalid input",
    };
  }

  const { email, password, name } = validationResult.data;

  const supabase = await createClient();

  // Where Supabase sends the user after they click the confirmation link in
  // their email. GoTrue only honours this redirect when its origin matches the
  // project's Site URL (or appears in the dashboard's Redirect URLs allow-list)
  // — see docs/reference/DEPLOYMENT.md. The sign-in page reads the `verified`
  // param to show "Account verified! Please sign in to continue".
  const headerList = await headers();
  const origin =
    headerList.get("origin") ??
    `${headerList.get("x-forwarded-proto")?.split(",")[0] ?? "http"}://${
      headerList.get("host") ?? "localhost:3000"
    }`;

  // Sign up the user with Supabase Auth
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name: name || email.split("@")[0],
      },
      emailRedirectTo: `${origin}/sign-in?verified=1`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.user) {
    return { error: "Failed to create user" };
  }

  // Insert user into our public users table
  try {
    await db.insert(users).values({
      authId: data.user.id,
      email: email,
      name: name || email.split("@")[0],
      currency: "USD",
      theme: "system",
    });
  } catch (dbError) {
    // If user already exists, that's okay - they might be signing up again
    console.error("Error inserting user into database:", dbError);
    // Continue anyway as the auth user was created
  }

  // When email confirmation is required Supabase returns no session until the
  // user clicks the link in their email. Redirecting to "/" would just bounce
  // them back to /sign-in via the middleware with no feedback, so instead let
  // the sign-up page show the "check your email" message.
  if (!data.session) {
    return { error: null, success: true };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/sign-in");
}

