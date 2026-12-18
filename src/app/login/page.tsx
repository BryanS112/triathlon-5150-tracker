"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Flame, Loader2, AlertCircle, Lock, Mail, User } from "lucide-react";
import { loginWithPassword, registerAccount } from "@/app/auth/actions";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = React.useState<"login" | "register">("login");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Por favor, ingresa tu correo electrónico y contraseña.");
      return;
    }

    setIsLoading(true);

    try {
      const res =
        mode === "login"
          ? await loginWithPassword(email, password)
          : await registerAccount(email, password, fullName);

      if (!res.ok) {
        setErrorMessage(res.error);
        setIsLoading(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get("next");
      const target =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : "/";

      router.replace(target);
      router.refresh();
    } catch {
      setErrorMessage(
        "Ocurrió un error al verificar tus credenciales. Intenta nuevamente."
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle showLabel />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="flex size-12 items-center justify-center rounded-xl border border-champagne/25 bg-champagne/12 text-champagne">
            <Flame className="size-6" />
          </div>
          <div className="space-y-1">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              Preparación Triatlón
            </span>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              5150 Cartagena Tracker
            </h1>
            <p className="text-sm text-muted-foreground">
              Control de carga, fuerza y resistencia para tu ciclo 5150
            </p>
          </div>
        </div>

        <Card className="border-border">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="font-display text-lg">
              {mode === "login" ? "Iniciar sesión" : "Crear cuenta de atleta"}
            </CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Ingresa con tu cuenta para acceder al panel de entrenamiento."
                : "Crea tu usuario para guardar sesiones, wellness y progreso."}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-burgundy/30 bg-burgundy/12 p-3 text-xs font-medium text-burgundy"
                >
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span className="break-words">{errorMessage}</span>
                </div>
              )}

              {mode === "register" && (
                <div className="space-y-2">
                  <Label htmlFor="fullName">Nombre del atleta</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Brayan Sandoval"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={isLoading}
                      className="pl-9"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Correo electrónico</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="atleta@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    required
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    required
                    className="pl-9"
                  />
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                className="w-full font-semibold"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>
                      {mode === "login"
                        ? "Verificando credenciales..."
                        : "Creando cuenta..."}
                    </span>
                  </>
                ) : (
                  <span>
                    {mode === "login" ? "Acceder al panel" : "Registrar y entrar"}
                  </span>
                )}
              </Button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setErrorMessage(null);
                  setMode((prev) => (prev === "login" ? "register" : "login"));
                }}
                className="text-center text-xs font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
              >
                {mode === "login"
                  ? "¿Primera vez aquí? Crear cuenta de atleta"
                  : "¿Ya tienes cuenta? Iniciar sesión"}
              </button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
