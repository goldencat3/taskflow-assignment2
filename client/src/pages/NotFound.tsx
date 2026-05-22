import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, ArrowLeft, Home } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_oklch(0.7_0.15_255_/_0.18),_transparent_30%),radial-gradient(circle_at_bottom_right,_oklch(0.74_0.12_190_/_0.14),_transparent_32%)]" />
      <Card className="relative mx-4 w-full max-w-2xl rounded-[2rem] border-border/60 bg-card/90 shadow-2xl shadow-black/15 backdrop-blur">
        <CardContent className="p-8 text-left md:p-10">
          <div className="space-y-6">
            <Badge className="w-fit rounded-full bg-primary/15 px-3 py-1 text-xs uppercase tracking-[0.2em] text-primary hover:bg-primary/15">
              TaskFlow route error
            </Badge>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">This page is outside the current workspace map.</h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground md:text-base">
                The address may be outdated, incomplete, or no longer available. Use the main workspace entry points below to continue working.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button className="rounded-2xl" onClick={() => setLocation("/")}>
                <Home className="mr-2 h-4 w-4" />
                Return to overview
              </Button>
              <Button variant="outline" className="rounded-2xl" onClick={() => window.history.back()}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Go back
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
