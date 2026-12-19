import AuthPage from "@/components/account/AuthPage";
export const metadata = {
  title: "My Account | J.M. Tyres",
  description:
    "Sign in to submit and track owner-approved J.M. Tyres purchase requests.",
  robots: { index: false, follow: false },
};
export default function AccountPage() {
  return <AuthPage />;
}
