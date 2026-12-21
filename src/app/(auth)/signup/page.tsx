import { AuthForm } from "@/components/auth-form";
import { signup } from "@/app/auth/actions";

export default function SignupPage() {
  return (
    <AuthForm
      action={signup}
      title="Create your account"
      description="Set up your AI receptionist in a few minutes."
      submitLabel="Sign up"
      fields={[
        { name: "name", label: "Your name", type: "text", autoComplete: "name" },
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password (8+ characters)", type: "password", autoComplete: "new-password" },
      ]}
      footer={[{ text: "Already have an account?", href: "/login", label: "Log in" }]}
    />
  );
}
