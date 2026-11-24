import { Suspense } from "react";
import { AuthForm } from "../../components/auth-form";
import { Loading } from "../../components/ui";
export default function Login() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
