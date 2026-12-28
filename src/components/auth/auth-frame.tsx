import { SignInFrame } from "@/kit/SignIn";

// The frame of the vendor sign-in and password pages.
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <SignInFrame
      door="business"
      aside={
        // MOCK: BRDRS hasn't given the privacy and terms URLs yet, so these open the public site's pages.
        <span className="flex gap-5">
          <a href="https://brdrs.io/privacy-policy">Privacy</a>
          <a href="https://brdrs.io/terms-of-service">Terms</a>
        </span>
      }
    >
      {children}
    </SignInFrame>
  );
}
