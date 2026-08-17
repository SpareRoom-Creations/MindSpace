import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { LayoutGrid, Bell, Repeat, Users } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-indigo-50 via-white to-white flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 max-w-5xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <img src="/logo.svg" alt="MindSpace" className="w-8 h-8" />
          <span className="text-lg font-semibold text-gray-900">MindSpace</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/sign-in">
            <Button variant="ghost" data-testid="button-sign-in">Sign in</Button>
          </Link>
          <Link href="/sign-up">
            <Button data-testid="button-sign-up">Get started</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 max-w-2xl leading-tight">
          One calm space for everything on your mind
        </h1>
        <p className="mt-4 text-lg text-gray-600 max-w-xl">
          Tasks, ideas, purchases, gifts, reminders and more — organized on a
          personal kanban board that syncs across your devices and can be
          shared with the people you plan with.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/sign-up">
            <Button size="lg" data-testid="button-cta">Create your board</Button>
          </Link>
          <Link href="/sign-in">
            <Button size="lg" variant="outline">I already have an account</Button>
          </Link>
        </div>

        <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl w-full pb-16">
          {[
            { icon: LayoutGrid, label: "Flexible boards" },
            { icon: Repeat, label: "Recurring tasks" },
            { icon: Bell, label: "Smart reminders" },
            { icon: Users, label: "Share & collaborate" },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-2 text-gray-700">
              <div className="w-11 h-11 rounded-xl bg-indigo-100 flex items-center justify-center">
                <Icon className="w-5 h-5 text-indigo-600" />
              </div>
              <span className="text-sm font-medium">{label}</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
