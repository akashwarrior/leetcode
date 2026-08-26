import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  updateUser,
  changePassword,
  deleteUser,
  revokeOtherSessions,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
} = authClient;

/** Forces all mounted Better Auth `useSession()` hooks to refetch. */
export function notifySessionUpdated() {
  authClient.$store.notify("$sessionSignal");
}
