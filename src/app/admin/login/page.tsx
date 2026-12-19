import { AuthError } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Grid2X2 } from "lucide-react";
import { signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/admin/input";
import { getActor } from "@/lib/access";

async function login(form: FormData) {
  "use server";
  try {
    await signIn("credentials", { email: field(form, "email"), password: form.get("password"), redirectTo: "/admin" });
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login?error=credentials");
    throw error;
  }
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getActor()) redirect("/admin");
  const { error } = await searchParams;
  return <main className="studio-login">
    <form className="studio-panel" action={login}>
      <Link className="studio-brand" href="/"><Grid2X2 size={19} /> Droidfield</Link>
      <h1>Sign in to Studio</h1>
      <p>Use your staff account to manage the Android catalog.</p>
      {error && <p className="studio-error" role="alert">Sign-in failed. Check your credentials or try again later.</p>}
      <label>Email address<input type="email" name="email" autoComplete="username" required /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
      <Button type="submit">Sign in</Button>
    </form>
  </main>;
}
