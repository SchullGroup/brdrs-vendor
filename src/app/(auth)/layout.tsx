// The signed-out pages render on the server, so they keep instant-navigation validation
// (next.config.ts only validates segments that opt in).
export const instant = true;

// Signed-out pages: no sidebar or top bar. Each page brings its own frame, because choosing an account fills the screen.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
