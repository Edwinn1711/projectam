import { createAuthClient } from "better-auth/react";
import { toast } from "sonner";

export const authClient = createAuthClient();

export async function signOut() {
  const { error } = await authClient.signOut();
  if (error) {
    toast.error("Could not log out. Try again.");
    return;
  }
  // Muat ulang penuh supaya data user lama di cache router ikut hilang.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}
