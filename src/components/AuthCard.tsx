"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import Link from "next/link"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { WinIcon } from "@/components/WinIcon"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { notifyUpdateFailed } from "@/components/UpdateFailedToast"
import AppTitle from "@/components/AppTitle"

export interface AuthFormValues {
  email: string
  password: string
}

export interface AuthCardProps {
  title: string
  description: React.ReactNode
  submitLabel: string
  submittingLabel: string
  footerPrompt: string
  footerLinkText: string
  footerLinkHref: string
  passwordPlaceholder: string
  passwordSchema: z.ZodType<string, string>
  onSubmit: (values: AuthFormValues) => Promise<string | null | void>
  errorToast: string
}

const emailSchema = z.string().email("Invalid email address")

// Next.js redirect errors carry a digest starting with "NEXT_REDIRECT" (the
// same contract its internal isRedirectError check uses). When a server action
// redirects, the awaited promise rejects with that error instead of resolving,
// so a successful sign-in surfaces here as a throw rather than a value.
function isRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  )
}

export default function AuthCard({
  title,
  description,
  submitLabel,
  submittingLabel,
  footerPrompt,
  footerLinkText,
  footerLinkHref,
  passwordPlaceholder,
  passwordSchema,
  onSubmit,
  errorToast,
}: AuthCardProps) {
  const [serverError, setServerError] = React.useState<string | null>(null)
  // Set when the server action redirects on success. Holds the loading state
  // (spinner + disabled inputs) until the navigation unmounts this page, so
  // the form never re-enables while the user is mid-login.
  const [pendingRedirect, setPendingRedirect] = React.useState(false)

  const schema = z.object({
    email: emailSchema,
    password: passwordSchema,
  })

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const handleSubmit = async (data: AuthFormValues) => {
    // Only guard on our own lock state: RHF sets `isSubmitting` to true before
    // invoking onValid, so reading `form.formState.isSubmitting` here would
    // always see true and block every submission. The disabled trigger during
    // submission already comes from RHF's own isSubmitting state.
    if (pendingRedirect) return
    setServerError(null)
    try {
      const error = await onSubmit(data)
      if (error) {
        setServerError(error)
        form.setError("root", { message: error })
        notifyUpdateFailed(errorToast)
      }
    } catch (error) {
      if (isRedirectError(error)) {
        // Auth succeeded server-side; the action is redirecting to the app.
        // Keep the loading state up until the navigation unmounts this page,
        // then re-throw so Next.js's redirect handling performs the navigation.
        setPendingRedirect(true)
        throw error
      }
      // Unexpected failure (network error, etc.): reset so the user can retry.
      const message = error instanceof Error ? error.message : errorToast
      setServerError(message)
      form.setError("root", { message })
      notifyUpdateFailed(errorToast)
    }
  }

  const isBusy = form.formState.isSubmitting || pendingRedirect

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="flex items-center flex-col">
        <div className="mb-10">
          <AppTitle className="text-[48pt] sm:text-[96pt]" />
        </div>
        <Card className="w-full max-w-md">
          {/* Win95 title bar for the dialog window */}
          <div className="win-titlebar flex items-center gap-2 px-2 py-1 -mt-6">
            <WinIcon name="lock" size={14} />
            <span className="text-xs sm:text-sm">{title}</span>
            <div className="ml-auto flex items-center gap-0.5">
              <span className="win-ctrl" aria-hidden>
                _
              </span>
              <span className="win-ctrl" aria-hidden>
                □
              </span>
              <span
                className="win-ctrl"
                aria-hidden
                onClick={() =>
                  window.alert("Nice try! You can't cancel logging in.")
                }
              >
                ✕
              </span>
            </div>
          </div>
          <CardHeader>
            <CardTitle className="text-xl font-black">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-4"
              >
                {serverError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                    {serverError}
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="Enter your email"
                          disabled={isBusy}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder={passwordPlaceholder}
                          disabled={isBusy}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isBusy}
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {submittingLabel}
                    </>
                  ) : (
                    submitLabel
                  )}
                </Button>
              </form>
            </Form>
            <div className="mt-4 text-center text-sm">
              {footerPrompt}{" "}
              <Link href={footerLinkHref} className="text-action-blue hover:underline">
                {footerLinkText}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
