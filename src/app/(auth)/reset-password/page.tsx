import { AuthForm } from "@/components/auth-form";
import { resetPassword } from "@/app/auth/actions";

export default function ResetPasswordPage() {
  return (
    <AuthForm
      action={resetPassword}
      title="Choose a new password"
      description="Use at least 8 characters."
      submitLabel="Save password"
      fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password" }]}
    />
  );
}
