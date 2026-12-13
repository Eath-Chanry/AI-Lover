import { OnboardingFlow } from "./onboarding-flow";

export const metadata = { title: "Get started · AppMind Academy" };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ idea?: string }>;
}) {
  const { idea } = await searchParams;
  return <OnboardingFlow idea={idea?.slice(0, 200) ?? ""} />;
}
