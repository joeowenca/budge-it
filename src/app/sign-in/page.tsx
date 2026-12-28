"use client"

import * as z from "zod"
import { signIn } from "@/app/actions/auth"
import AuthCard from "@/components/AuthCard"

const signInPasswordSchema = z.string().min(1, "Password is required")

export default function SignInPage() {
  const onSubmit = async (values: { email: string; password: string }) => {
    const formData = new FormData()
    formData.append("email", values.email)
    formData.append("password", values.password)

    const result = await signIn(formData)
    return result?.error ?? null
  }

  return (
    <AuthCard
      title="Welcome Back"
      description="Sign in to continue"
      submitLabel="Sign In"
      submittingLabel="Signing in..."
      footerPrompt="Don't have an account?"
      footerLinkText="Sign Up"
      footerLinkHref="/sign-up"
      passwordPlaceholder="Enter your password"
      passwordSchema={signInPasswordSchema}
      errorToast="Sign in failed. Please try again."
      onSubmit={onSubmit}
    />
  )
}
