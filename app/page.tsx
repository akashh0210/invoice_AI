import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { adminDb } from "@/lib/firebase/admin";
import { Composer } from "@/components/Composer";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const snap = await adminDb().collection("users").doc(user.uid).get();
  const data = snap.data();
  if (!data?.onboardingComplete) redirect("/onboarding");

  return <Composer />;
}
