"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Flame, Loader2, AlertCircle, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      setErrorMessage(
        "Faltan las variables de entorno de Supabase (.env.local). Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        if (
          error.message.toLowerCase().includes("invalid login credentials") ||
          error.message.toLowerCase().includes("invalid_credentials")
        ) {
          setErrorMessage(
            "Credenciales inválidas. Verifica tu correo electrónico y contraseña."
          );
        } else {
          setErrorMessage(
            "No fue posible iniciar sesión. Verifica tus datos e inténtalo nuevamente."
          );
        }
        setIsLoading(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setErrorMessage(
        "Ocurrió un error de conexión al intentar iniciar sesión. Inténtalo de nuevo."
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      {/* Selector de tema en la esquina superior derecha */}
      <div className="absolute top-4 right-4">
        <ThemeToggle showLabel />
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* Identidad de marca deportiva */}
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
              Plataforma privada de control de carga, fuerza y resistencia
            </p>
          </div>
        </div>

        {/* Tarjeta de inicio de sesión */}
        <Card className="border-border">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="font-display text-lg">Iniciar sesión</CardTitle>
            <CardDescription>
              Ingresa con tu cuenta de atleta para acceder al panel de entrenamiento.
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
                  <span>{errorMessage}</span>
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
                    autoComplete="current-password"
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
                    <span>Verificando credenciales...</span>
                  </>
                ) : (
                  <span>Acceder al panel</span>
                )}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Acceso exclusivo personal · Sin registro público habilitado
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
