import { AuthForm } from "@/components/auth-form";
import { forgotPassword } from "@/app/auth/actions";

export default function ForgotPasswordPage() {
  return (
    <AuthForm
      action={forgotPassword}
      title="Reset your password"
      description="We'll email you a link to choose a new one."
      submitLabel="Send reset link"
      fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]}
      footer={[{ text: "Remembered it?", href: "/login", label: "Log in" }]}
    />
  );
}
