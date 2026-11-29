import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/lib/i18n";
import { LoginForm } from "./login-form";

const t = getDictionary("en");

export const metadata: Metadata = { title: t.login.title };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold">{t.login.title}</h1>
          </CardTitle>
          <CardDescription>{t.login.intro}</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense>
            <LoginForm t={t.login} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
