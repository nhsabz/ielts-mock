"use server";

import { redirect } from "next/navigation";
import { signOutCurrentUser } from "@/lib/auth/session";

export async function signOut() {
  await signOutCurrentUser();
  redirect("/login");
}
