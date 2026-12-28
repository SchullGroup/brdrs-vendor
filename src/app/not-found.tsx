import { Btn, Outcome } from "@/kit/kit";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh w-full place-items-center px-6 py-16">
      <Outcome mood="lost" title="There’s nothing here" actions={<><Btn to="/">Go to your overview</Btn><Btn kind="soft" to="/help">Get help</Btn></>}>The address may be mistyped, or the page may have moved.</Outcome>
    </main>
  );
}
