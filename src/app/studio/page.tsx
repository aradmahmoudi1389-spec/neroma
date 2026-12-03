import { redirect } from "next/navigation";

/** The studio always works on one project. Projects are chosen from the dashboard. */
export default function StudioPage() {
  redirect("/dashboard");
}
