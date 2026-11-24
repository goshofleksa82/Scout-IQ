import { Suspense } from "react";
import { AuthForm } from "../../components/auth-form";
import { Loading } from "../../components/ui";
export default function Register() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
