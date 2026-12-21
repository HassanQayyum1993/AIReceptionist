import { AuthForm } from "@/components/auth-form";
import { login } from "@/app/auth/actions";

export default function LoginPage() {
  return (
    <AuthForm
      action={login}
      title="Log in"
      description="Welcome back."
      submitLabel="Log in"
      fields={[
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]}
      footer={[
        { text: "New here?", href: "/signup", label: "Create an account" },
        { text: "Forgot it?", href: "/forgot-password", label: "Reset password" },
      ]}
    />
  );
}
