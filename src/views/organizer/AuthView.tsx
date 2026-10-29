import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Logo from "@/components/Logo";
import heroImage from "@/assets/hero-trail.webp";
import { useAuth } from "@/contexts/AuthContext";
import { dataSource } from "@/lib/dataSource";

interface AuthViewProps {
  /** Story/seed only — pins the submit buttons in their "Signing in…" loading state. Defaults to idle. */
  initialLoading?: boolean;
}

const AuthView = ({ initialLoading = false }: AuthViewProps = {}) => {
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const { login, loginWithPassword } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (dataSource === "supabase") {
      // Real auth: email+password against Supabase; role comes from the session.
      setIsLoading(true);
      setLoginError(null);
      void loginWithPassword(loginEmail, loginPassword).then((res) => {
        setIsLoading(false);
        if (res.ok) navigate(res.role === "admin" ? "/admin" : "/dashboard");
        else setLoginError(res.error);
      });
      return;
    }
    setIsLoading(true);
    const role = loginEmail.trim().toLowerCase() === "admin@mytrails.com" ? "admin" : "organizer";
    setTimeout(() => {
      setIsLoading(false);
      login(role);
      navigate(role === "admin" ? "/admin" : "/dashboard");
    }, 800);
  };


  return (
    <div className="flex min-h-screen">
      {/* Left Side - Image */}
      <div className="relative hidden w-1/2 lg:block">
        <img
          src={heroImage}
          alt="Mountain trail at sunrise"
          width={1920}
          height={1080}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 via-transparent to-transparent" />
        <div className="absolute bottom-12 left-12 max-w-md">
          <h2 className="mb-4 text-4xl font-bold text-primary-foreground">
            Organize Extraordinary Trail Events
          </h2>
          <p className="text-lg text-primary-foreground/90">
            From registration to race day, My Trails gives you everything you
            need to create unforgettable trail running experiences in Thailand.
          </p>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="flex w-full flex-col justify-center px-8 lg:w-1/2 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8">
            <Logo size="lg" />
            <p className="mt-3 text-muted-foreground">
              Event management for trail runners
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                placeholder="organizer@example.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading ? "Signing in..." : "Log In"}
            </Button>
            {loginError && (
              <p className="text-center text-sm text-destructive">{loginError}</p>
            )}
            <p className="text-center text-sm text-muted-foreground">
              <a href="#" className="hover:text-primary">
                Forgot your password?
              </a>
            </p>
          </form>
          <p className="mt-8 border-t border-border pt-6 text-center text-sm text-muted-foreground">
            New organizer? MyTrails sets up organizer accounts for you.
            <br />
            Contact MyTrails to get your organization onboarded.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthView;
