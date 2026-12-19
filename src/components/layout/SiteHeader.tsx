"use client";
import SideNav from "./SideNav";
export default function SiteHeader({ user }: { user: unknown }) {
  return <SideNav user={user} />;
}