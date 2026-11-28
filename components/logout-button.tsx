"use client";

import { signOut } from "next-auth/react";

export function LogoutButton() {
  return <button className="button button-outline" onClick={() => { void signOut({ callbackUrl: "/login" }); }} type="button">Logout</button>;
}
