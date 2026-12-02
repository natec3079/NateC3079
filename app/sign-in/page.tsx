import { SignInForm } from "./sign-in-form";

export default function SignInPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-3xl font-bold">Sign in</h1>
      <p className="mb-6 text-bark/70">We’ll email you a link. No password needed.</p>
      <SignInForm />
    </div>
  );
}
