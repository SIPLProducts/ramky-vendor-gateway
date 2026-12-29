import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { Alert, AlertDescription } from '@/components/ui/alert';

import { Mail, Lock, Loader2, AlertCircle } from 'lucide-react';
import { z } from 'zod';
import ramkyGroupOverview from '@/assets/ramky-group-overview.jpeg';
import { ForgotPasswordDialog } from '@/components/auth/ForgotPasswordDialog';


const emailSchema = z.string().email('Please enter a valid email address');
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');

export default function Auth() {
  const navigate = useNavigate();
  const { user, loading: authLoading, rolesLoading, signIn, signOut, isVendor, userRole } = useAuth();
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  
  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  

  useEffect(() => {
    if (!user || authLoading || rolesLoading || !userRole) return;
    if (isVendor) {
      // Vendors are not allowed to sign in via the generic /auth screen.
      void signOut();
      setError('Vendor accounts must use the invitation link sent by email, or the Vendor Login page.');
      return;
    }
    navigate('/dashboard');
  }, [user, authLoading, rolesLoading, userRole, isVendor, navigate, signOut]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      emailSchema.parse(loginEmail);
      passwordSchema.parse(loginPassword);
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.errors[0].message);
        return;
      }
    }

    setIsLoading(true);
    const { error } = await signIn(loginEmail, loginPassword);
    setIsLoading(false);

    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        setError('Invalid email or password. Please try again.');
      } else if (error.message.includes('Email not confirmed')) {
        setError('Please verify your email before logging in.');
      } else {
        setError(error.message);
      }
    }
  };


  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="login-theme login-page relative min-h-screen flex flex-col md:flex-row overflow-hidden bg-gradient-to-br from-[hsl(210_60%_98%)] via-[hsl(205_55%_96%)] to-[hsl(210_40%_99%)]">

      {/* Left Panel — Branding */}
      <div className="relative hidden md:flex md:w-[58%] lg:w-[60%] items-center justify-center bg-white overflow-hidden">
        <img
          src={ramkyGroupOverview}
          alt="Ramky Group — Towards sustainable growth"
          className="absolute inset-0 h-full w-full object-contain"
        />
      </div>



      {/* Right Panel — Auth Form */}
      <div className="login-panel relative w-full md:w-[42%] lg:w-[40%] flex flex-col justify-center p-3">
        <div className="login-circle-content w-full mx-auto">



          <Card className="login-card border-0">
            <CardHeader className="login-card-header text-center pb-2">
              <CardTitle className="login-title text-2xl">Welcome</CardTitle>
              <CardDescription className="login-subtitle">
                Sign in to your account
              </CardDescription>
            </CardHeader>
            <CardContent className="login-card-content">
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {error}
                    {error.toLowerCase().includes('vendor') && (
                      <span className="block mt-2">
                        Go to{' '}
                        <button
                          type="button"
                          onClick={() => navigate('/vendor/login')}
                          className="underline font-medium"
                        >
                          Vendor Login
                        </button>
                        .
                      </span>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-success/10 text-success border-success">
                  <AlertDescription>{success}</AlertDescription>
                </Alert>
              )}

              <div className="w-full">
                <div>

                  <form onSubmit={handleLogin} className="login-form space-y-4">
                    <div className="login-field space-y-2">
                      <Label htmlFor="login-email" className="login-field-label">Email</Label>
                      <div className="relative">
                        <Mail className="login-input-icon absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="login-email"
                          type="email"
                          placeholder="you@company.com"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          className="login-input pl-10"
                          required
                        />
                      </div>
                    </div>

                    <div className="login-field space-y-2">
                      <Label htmlFor="login-password" className="login-field-label">Password</Label>
                      <div className="relative">
                        <Lock className="login-input-icon absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="login-password"
                          type="password"
                          placeholder="••••••••"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          className="login-input pl-10"
                          required
                        />
                      </div>
                    </div>

                    <Button type="submit" className="login-submit w-full gap-2" disabled={isLoading}>
                      {isLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Signing in...
                        </>
                      ) : (
                        <>
                          Sign In
                        </>
                      )}
                    </Button>

                    <div className="login-forgot text-center">
                      <button
                        type="button"
                        onClick={() => setForgotOpen(true)}
                        className="text-sm text-primary hover:underline focus:outline-none"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="login-footer text-center text-sm text-muted-foreground mt-6">
            © 2026 Sharvi Infotech Private Limited. All rights reserved.
          </p>
          <p className="login-footer text-center text-sm text-muted-foreground mt-2">
            For any queries or support, please contact:{" "}
            <a href="mailto:vyapaarsupport@ramky.com" className="text-primary hover:underline">
              vyapaarsupport@ramky.com
            </a>
          </p>
        </div>
      </div>

      <ForgotPasswordDialog open={forgotOpen} onOpenChange={setForgotOpen} />
    </div>
  );
}
