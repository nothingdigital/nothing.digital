import { Quote } from "lucide-react";

export interface TestimonialCardProps {
  quote: string;
  name: string;
  role: string;
}

export function TestimonialCard({ quote, name, role }: TestimonialCardProps) {
  return (
    <div className="h-full rounded-xl border-2 border-border bg-card p-6 shadow-md">
      <Quote className="h-6 w-6 text-primary/60" aria-hidden />
      <blockquote className="mt-4 leading-relaxed text-foreground">
        &ldquo;{quote}&rdquo;
      </blockquote>
      <footer className="mt-6">
        <p className="font-display text-sm">{name}</p>
        <p className="text-sm text-muted-foreground">{role}</p>
      </footer>
    </div>
  );
}
